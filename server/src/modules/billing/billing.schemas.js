'use strict';

const { z, requiredText, optionalText, id, optionalId, optionalDate, optionalDateTime, money, positiveInt, listQuery, emptyToNull } = require('../../utils/validators');

const ITEM_TYPES = ['CONSULTATION', 'LABORATORY', 'PHARMACY', 'ADMISSION', 'PROCEDURE', 'OTHER'];
const SOURCE_TYPES = ['APPOINTMENT', 'LAB_ITEM', 'PRESCRIPTION_ITEM', 'ADMISSION'];
const METHODS = ['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'CHEQUE', 'OTHER'];
const STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'];

const invoiceCreate = z
  .object({
    patientId: id,
    admissionId: optionalId,
    discount: z.preprocess((v) => (v === '' || v === null || v === undefined ? '0' : v), money),
    notes: optionalText(500),
    items: z
      .array(
        z
          .object({
            itemType: z.enum(ITEM_TYPES),
            description: requiredText(255, 'Description is required'),
            quantity: positiveInt('Quantity', 100000),
            unitPrice: money,
            sourceType: z.preprocess(emptyToNull, z.enum(SOURCE_TYPES).nullable().optional()),
            sourceId: optionalId,
          })
          .refine((i) => Boolean(i.sourceType) === Boolean(i.sourceId), { message: 'Source type and id must be provided together', path: ['sourceId'] })
      )
      .min(1, 'Add at least one item')
      .max(100),
  });

const invoiceList = listQuery({
  status: z.preprocess(emptyToNull, z.enum(STATUSES).nullable().optional()),
  patientId: optionalId,
  dateFrom: optionalDate,
  dateTo: optionalDate,
  outstandingOnly: z.preprocess((v) => (v === 'true' ? true : v === 'false' || v === '' ? undefined : v), z.boolean().optional()),
});

const cancel = z.object({ reason: requiredText(255, 'Please give a reason') });

const payment = z
  .object({
    amount: money,
    method: z.enum(METHODS, { errorMap: () => ({ message: 'Select a payment method' }) }),
    transactionRef: optionalText(100),
    paidAt: optionalDateTime,
    notes: optionalText(255),
  })
  .refine((p) => p.method === 'CASH' || p.method === 'OTHER' || Boolean(p.transactionRef), {
    message: 'A transaction reference is required for this payment method',
    path: ['transactionRef'],
  });

const paymentList = listQuery({
  method: z.preprocess(emptyToNull, z.enum(METHODS).nullable().optional()),
  dateFrom: optionalDate,
  dateTo: optionalDate,
  invoiceId: optionalId,
});

const patientParams = z.object({ patientId: id });

module.exports = { invoiceCreate, invoiceList, cancel, payment, paymentList, patientParams, ITEM_TYPES, SOURCE_TYPES, METHODS };
