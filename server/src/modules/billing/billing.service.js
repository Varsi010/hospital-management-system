'use strict';

/**
 * Billing. Money is stored as DECIMAL(12,2) and calculated in integer cents.
 * Invoice creation, payments and cancellations run in transactions with row
 * locks so totals and balances stay consistent.
 */
const db = require('../../database/db');
const ApiError = require('../../utils/api-error');
const { config } = require('../../config/env');
const { paginate, like } = require('../../utils/pagination');
const { writeAudit } = require('../../utils/audit');
const { nextNumber } = require('../../utils/sequence');
const { toCents, fromCents } = require('../../utils/money');
const { toSqlDateTime, parseSqlDateTime } = require('../../utils/dates');

/* ------------------------------- Helpers ------------------------------- */

/** NOT EXISTS sub-query: the source has not been billed on a non-cancelled invoice. */
function notBilled(sourceType, column) {
  return function sub() {
    this.select(db.raw('1'))
      .from('invoice_items as bi')
      .join('invoices as binv', 'binv.id', 'bi.invoice_id')
      .where('bi.source_type', sourceType)
      .whereRaw('bi.source_id = ??', [column])
      .whereNot('binv.status', 'CANCELLED');
  };
}

function admissionDays(admittedAt, dischargedAt) {
  const start = parseSqlDateTime(admittedAt);
  const end = dischargedAt ? parseSqlDateTime(dischargedAt) : new Date();
  return Math.max(1, Math.ceil((end - start) / 86400000));
}

/* --------------------------- Unbilled charges --------------------------- */

/** Suggests billable items for a patient from other modules (not yet invoiced). */
async function unbilledCharges(patientId) {
  const patient = await db('patients').where({ id: patientId }).first('id');
  if (!patient) throw ApiError.notFound('Patient not found');

  const consultations = await db('appointments as a')
    .join('doctors as doc', 'doc.id', 'a.doctor_id')
    .join('employees as e', 'e.id', 'doc.employee_id')
    .where('a.patient_id', patientId)
    .whereIn('a.status', ['CHECKED_IN', 'COMPLETED'])
    .whereNotExists(notBilled('APPOINTMENT', 'a.id'))
    .select('a.id', 'a.appointment_no', 'a.start_at', 'doc.consultation_fee', 'e.first_name', 'e.last_name');

  const labItems = await db('lab_request_items as li')
    .join('lab_requests as lr', 'lr.id', 'li.lab_request_id')
    .join('lab_tests as t', 't.id', 'li.lab_test_id')
    .where('lr.patient_id', patientId)
    .whereNot('lr.status', 'CANCELLED')
    .whereNotExists(notBilled('LAB_ITEM', 'li.id'))
    .select('li.id', 'li.price', 't.name', 'lr.request_no', 'lr.created_at');

  const pharmacyItems = await db('prescription_items as pi')
    .join('prescriptions as rx', 'rx.id', 'pi.prescription_id')
    .join('medicines as m', 'm.id', 'pi.medicine_id')
    .where('rx.patient_id', patientId)
    .where('pi.quantity_dispensed', '>', 0)
    .whereNotExists(notBilled('PRESCRIPTION_ITEM', 'pi.id'))
    .select('pi.id', 'pi.quantity_dispensed', 'pi.unit_price', 'm.name', 'm.strength', 'rx.prescription_no');

  const admissions = await db('admissions as ad')
    .join('wards as w', 'w.id', 'ad.ward_id')
    .where('ad.patient_id', patientId)
    .where('ad.status', 'DISCHARGED')
    .whereNotExists(notBilled('ADMISSION', 'ad.id'))
    .select('ad.id', 'ad.admission_no', 'ad.admitted_at', 'ad.discharged_at', 'w.name as ward_name', 'w.daily_rate');

  return [
    ...consultations.map((c) => ({
      itemType: 'CONSULTATION',
      sourceType: 'APPOINTMENT',
      sourceId: c.id,
      description: `Consultation - Dr. ${c.firstName} ${c.lastName} (${c.appointmentNo}, ${c.startAt.slice(0, 10)})`,
      quantity: 1,
      unitPrice: c.consultationFee,
    })),
    ...labItems.map((l) => ({
      itemType: 'LABORATORY',
      sourceType: 'LAB_ITEM',
      sourceId: l.id,
      description: `Lab test - ${l.name} (${l.requestNo})`,
      quantity: 1,
      unitPrice: l.price,
    })),
    ...pharmacyItems.map((p) => ({
      itemType: 'PHARMACY',
      sourceType: 'PRESCRIPTION_ITEM',
      sourceId: p.id,
      description: `Medicine - ${[p.name, p.strength].filter(Boolean).join(' ')} (${p.prescriptionNo})`,
      quantity: Number(p.quantityDispensed),
      unitPrice: p.unitPrice,
    })),
    ...admissions.map((a) => ({
      itemType: 'ADMISSION',
      sourceType: 'ADMISSION',
      sourceId: a.id,
      admissionId: a.id,
      description: `Ward charges - ${a.wardName} (${a.admissionNo}, ${admissionDays(a.admittedAt, a.dischargedAt)} day(s))`,
      quantity: admissionDays(a.admittedAt, a.dischargedAt),
      unitPrice: a.dailyRate,
    })),
  ];
}

/** Verifies that a linked source exists, belongs to the patient and is unbilled. */
async function assertSource(trx, patientId, item) {
  const lookups = {
    APPOINTMENT: () => trx('appointments').where({ id: item.sourceId }).first('patient_id'),
    LAB_ITEM: () =>
      trx('lab_request_items as li').join('lab_requests as lr', 'lr.id', 'li.lab_request_id').where('li.id', item.sourceId).first('lr.patient_id'),
    PRESCRIPTION_ITEM: () =>
      trx('prescription_items as pi').join('prescriptions as rx', 'rx.id', 'pi.prescription_id').where('pi.id', item.sourceId).first('rx.patient_id'),
    ADMISSION: () => trx('admissions').where({ id: item.sourceId }).first('patient_id'),
  };
  const source = await lookups[item.sourceType]();
  if (!source || source.patientId !== patientId) {
    throw ApiError.validation(`Linked ${item.sourceType.toLowerCase().replace('_', ' ')} does not belong to this patient.`);
  }
  const billed = await trx('invoice_items as ii')
    .join('invoices as inv', 'inv.id', 'ii.invoice_id')
    .where({ 'ii.source_type': item.sourceType, 'ii.source_id': item.sourceId })
    .whereNot('inv.status', 'CANCELLED')
    .first('inv.invoice_no');
  if (billed) throw ApiError.conflict(`"${item.description}" is already billed on invoice ${billed.invoiceNo}.`, 'ALREADY_BILLED');
}

/* ------------------------------- Invoices ------------------------------- */

function invoiceBase() {
  return db('invoices as i')
    .join('patients as p', 'p.id', 'i.patient_id')
    .leftJoin('admissions as ad', 'ad.id', 'i.admission_id')
    .leftJoin('users as cu', 'cu.id', 'i.created_by')
    .select(
      'i.*',
      db.raw('(i.total - i.amount_paid) as balance'),
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'p.phone as patient_phone',
      'p.address as patient_address',
      'ad.admission_no',
      'cu.full_name as created_by_name'
    );
}

async function listInvoices(q) {
  const query = invoiceBase();
  if (q.status) query.where('i.status', q.status);
  if (q.outstandingOnly) query.whereIn('i.status', ['UNPAID', 'PARTIALLY_PAID']);
  if (q.patientId) query.where('i.patient_id', q.patientId);
  if (q.dateFrom) query.where('i.issued_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('i.issued_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b.where('i.invoice_no', 'like', s).orWhere('p.patient_no', 'like', s).orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { issuedAt: 'i.issued_at', total: 'i.total', status: 'i.status', invoiceNo: 'i.invoice_no', balance: 'balance' }, { by: 'issuedAt', dir: 'desc' });
}

async function getInvoice(id) {
  const invoice = await invoiceBase()
    .leftJoin('users as xu', 'xu.id', 'i.cancelled_by')
    .select('xu.full_name as cancelled_by_name')
    .where('i.id', id)
    .first();
  if (!invoice) throw ApiError.notFound('Invoice not found');
  invoice.items = await db('invoice_items').where({ invoice_id: id }).orderBy('id');
  invoice.payments = await db('payments as pay')
    .leftJoin('users as u', 'u.id', 'pay.received_by')
    .where('pay.invoice_id', id)
    .select('pay.*', 'u.full_name as received_by_name')
    .orderBy('pay.paid_at');
  invoice.hospital = {
    name: config.app.hospitalName,
    address: config.app.hospitalAddress,
    phone: config.app.hospitalPhone,
    currencyCode: config.app.currencyCode,
  };
  return invoice;
}

async function createInvoice(data, ctx) {
  const patient = await db('patients').where({ id: data.patientId }).first('id');
  if (!patient) throw ApiError.validation('Patient not found.', [{ field: 'patientId', message: 'Patient not found' }]);
  if (data.admissionId) {
    const adm = await db('admissions').where({ id: data.admissionId }).first('patient_id');
    if (!adm || adm.patientId !== data.patientId) throw ApiError.validation('Admission does not belong to this patient.', [{ field: 'admissionId', message: 'Invalid admission' }]);
  }

  const seen = new Set();
  for (const item of data.items) {
    if (!item.sourceType) continue;
    const key = `${item.sourceType}:${item.sourceId}`;
    if (seen.has(key)) throw ApiError.validation('The same charge appears more than once on this invoice.');
    seen.add(key);
  }

  const lines = data.items.map((item) => {
    const unitCents = toCents(item.unitPrice);
    return { ...item, unitCents, lineCents: unitCents * item.quantity };
  });
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineCents, 0);
  const discountCents = toCents(data.discount);
  if (discountCents > subtotalCents) {
    throw ApiError.validation('Discount cannot exceed the subtotal.', [{ field: 'discount', message: 'Discount is larger than the subtotal' }]);
  }
  const totalCents = subtotalCents - discountCents;

  const id = await db.transaction(async (trx) => {
    for (const item of data.items) {
      if (item.sourceType) await assertSource(trx, data.patientId, item);
    }
    const invoiceNo = await nextNumber(trx, 'INV');
    const [newId] = await trx('invoices').insert({
      invoice_no: invoiceNo,
      patient_id: data.patientId,
      admission_id: data.admissionId ?? null,
      status: totalCents === 0 ? 'PAID' : 'UNPAID',
      subtotal: fromCents(subtotalCents),
      discount: fromCents(discountCents),
      total: fromCents(totalCents),
      amount_paid: '0.00',
      notes: data.notes ?? null,
      issued_at: toSqlDateTime(new Date()),
      created_by: ctx.user.id,
    });
    await trx('invoice_items').insert(
      lines.map((l) => ({
        invoice_id: newId,
        item_type: l.itemType,
        description: l.description,
        quantity: l.quantity,
        unit_price: fromCents(l.unitCents),
        line_total: fromCents(l.lineCents),
        source_type: l.sourceType ?? null,
        source_id: l.sourceId ?? null,
      }))
    );
    await writeAudit(trx, ctx, 'INVOICE_CREATED', 'invoice', newId, { invoiceNo, total: fromCents(totalCents) });
    return newId;
  });
  return getInvoice(id);
}

async function cancelInvoice(id, reason, ctx) {
  await db.transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id }).forUpdate().first();
    if (!invoice) throw ApiError.notFound('Invoice not found');
    if (invoice.status === 'CANCELLED') throw ApiError.conflict('Invoice is already cancelled.', 'INVALID_STATUS');
    if (toCents(invoice.amountPaid) > 0) {
      throw ApiError.conflict('Invoices with recorded payments cannot be cancelled.', 'HAS_PAYMENTS');
    }
    await trx('invoices').where({ id }).update({
      status: 'CANCELLED',
      cancel_reason: reason,
      cancelled_at: toSqlDateTime(new Date()),
      cancelled_by: ctx.user.id,
    });
    await writeAudit(trx, ctx, 'INVOICE_CANCELLED', 'invoice', id, { reason });
  });
  return getInvoice(id);
}

/* ------------------------------- Payments ------------------------------- */

async function recordPayment(invoiceId, data, ctx) {
  let paymentId;
  await db.transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id: invoiceId }).forUpdate().first();
    if (!invoice) throw ApiError.notFound('Invoice not found');
    if (invoice.status === 'CANCELLED') throw ApiError.conflict('Cannot record a payment on a cancelled invoice.', 'INVALID_STATUS');
    if (invoice.status === 'PAID') throw ApiError.conflict('This invoice is already fully paid.', 'INVALID_STATUS');

    const totalCents = toCents(invoice.total);
    const paidCents = toCents(invoice.amountPaid);
    const balanceCents = totalCents - paidCents;
    const amountCents = toCents(data.amount);
    if (amountCents <= 0) throw ApiError.validation('Payment amount must be greater than zero.', [{ field: 'amount', message: 'Must be greater than zero' }]);
    if (amountCents > balanceCents) {
      throw ApiError.validation(`Payment exceeds the outstanding balance (${fromCents(balanceCents)}).`, [
        { field: 'amount', message: `Maximum ${fromCents(balanceCents)}` },
      ]);
    }
    const paidAt = data.paidAt || toSqlDateTime(new Date());
    if (paidAt > toSqlDateTime(new Date())) throw ApiError.validation('Payment date cannot be in the future.', [{ field: 'paidAt', message: 'Future date' }]);

    const receiptNo = await nextNumber(trx, 'RCP');
    [paymentId] = await trx('payments').insert({
      receipt_no: receiptNo,
      invoice_id: invoiceId,
      amount: fromCents(amountCents),
      method: data.method,
      transaction_ref: data.transactionRef ?? null,
      paid_at: paidAt,
      notes: data.notes ?? null,
      received_by: ctx.user.id,
    });
    const newPaid = paidCents + amountCents;
    await trx('invoices').where({ id: invoiceId }).update({
      amount_paid: fromCents(newPaid),
      status: newPaid >= totalCents ? 'PAID' : 'PARTIALLY_PAID',
    });
    await writeAudit(trx, ctx, 'PAYMENT_RECORDED', 'invoice', invoiceId, { receiptNo, amount: fromCents(amountCents), method: data.method });
  });
  return { paymentId, invoice: await getInvoice(invoiceId) };
}

function paymentBase() {
  return db('payments as pay')
    .join('invoices as i', 'i.id', 'pay.invoice_id')
    .join('patients as p', 'p.id', 'i.patient_id')
    .leftJoin('users as u', 'u.id', 'pay.received_by')
    .select(
      'pay.*',
      'i.invoice_no',
      'i.total as invoice_total',
      'i.amount_paid as invoice_amount_paid',
      'p.patient_no',
      'p.first_name as patient_first_name',
      'p.last_name as patient_last_name',
      'u.full_name as received_by_name'
    );
}

async function listPayments(q) {
  const query = paymentBase();
  if (q.method) query.where('pay.method', q.method);
  if (q.invoiceId) query.where('pay.invoice_id', q.invoiceId);
  if (q.dateFrom) query.where('pay.paid_at', '>=', `${q.dateFrom} 00:00:00`);
  if (q.dateTo) query.where('pay.paid_at', '<=', `${q.dateTo} 23:59:59`);
  if (q.search) {
    const s = like(q.search);
    query.where((b) =>
      b
        .where('pay.receipt_no', 'like', s)
        .orWhere('i.invoice_no', 'like', s)
        .orWhere('pay.transaction_ref', 'like', s)
        .orWhereRaw("CONCAT(p.first_name, ' ', p.last_name) LIKE ?", [s])
    );
  }
  return paginate(query, q, { paidAt: 'pay.paid_at', amount: 'pay.amount', method: 'pay.method' }, { by: 'paidAt', dir: 'desc' });
}

async function getPayment(id) {
  const payment = await paymentBase().where('pay.id', id).first();
  if (!payment) throw ApiError.notFound('Payment not found');
  payment.hospital = {
    name: config.app.hospitalName,
    address: config.app.hospitalAddress,
    phone: config.app.hospitalPhone,
    currencyCode: config.app.currencyCode,
  };
  return payment;
}

module.exports = { unbilledCharges, listInvoices, getInvoice, createInvoice, cancelInvoice, recordPayment, listPayments, getPayment, admissionDays };
