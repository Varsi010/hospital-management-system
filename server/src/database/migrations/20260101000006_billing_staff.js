'use strict';

/** Phase 6/3 - Billing (invoices, items, payments) and staff attendance/leave. */
const { timestamps, userRef, requiredRef, optionalRef, addCheck } = require('../schema-helpers');

exports.up = async function up(knex) {
  await knex.schema.createTable('invoices', (t) => {
    t.increments('id');
    t.string('invoice_no', 20).notNullable().unique();
    requiredRef(t, 'patient_id', 'patients');
    optionalRef(t, 'admission_id', 'admissions');
    t.enu('status', ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED']).notNullable().defaultTo('UNPAID');
    t.decimal('subtotal', 12, 2).notNullable().defaultTo(0);
    t.decimal('discount', 12, 2).notNullable().defaultTo(0);
    t.decimal('total', 12, 2).notNullable().defaultTo(0);
    t.decimal('amount_paid', 12, 2).notNullable().defaultTo(0);
    t.string('notes', 500);
    t.datetime('issued_at').notNullable();
    t.datetime('cancelled_at').nullable();
    t.string('cancel_reason', 255);
    userRef(t, 'created_by');
    userRef(t, 'cancelled_by');
    timestamps(knex, t);
    t.index(['status']);
    t.index(['issued_at']);
  });
  await addCheck(knex, 'invoices', 'chk_invoices_amounts', 'amount_paid <= total AND discount <= subtotal');

  await knex.schema.createTable('invoice_items', (t) => {
    t.increments('id');
    t.integer('invoice_id').unsigned().notNullable().references('id').inTable('invoices').onDelete('CASCADE');
    t.enu('item_type', ['CONSULTATION', 'LABORATORY', 'PHARMACY', 'ADMISSION', 'PROCEDURE', 'OTHER']).notNullable();
    t.string('description', 255).notNullable();
    t.integer('quantity').unsigned().notNullable().defaultTo(1);
    t.decimal('unit_price', 12, 2).notNullable();
    t.decimal('line_total', 12, 2).notNullable();
    // Link to the billed source record (appointment, lab item, prescription item, admission)
    t.string('source_type', 30).nullable();
    t.integer('source_id').unsigned().nullable();
    t.index(['source_type', 'source_id']);
  });

  await knex.schema.createTable('payments', (t) => {
    t.increments('id');
    t.string('receipt_no', 20).notNullable().unique();
    requiredRef(t, 'invoice_id', 'invoices');
    t.decimal('amount', 12, 2).notNullable();
    t.enu('method', ['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'CHEQUE', 'OTHER']).notNullable();
    t.string('transaction_ref', 100);
    t.datetime('paid_at').notNullable();
    t.string('notes', 255);
    userRef(t, 'received_by');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['paid_at']);
  });
  await addCheck(knex, 'payments', 'chk_payments_amount', 'amount > 0');

  await knex.schema.createTable('attendance', (t) => {
    t.increments('id');
    requiredRef(t, 'employee_id', 'employees');
    t.date('attendance_date').notNullable();
    t.enu('status', ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE']).notNullable();
    t.time('check_in').nullable();
    t.time('check_out').nullable();
    t.string('notes', 255);
    userRef(t, 'recorded_by');
    timestamps(knex, t);
    t.unique(['employee_id', 'attendance_date']);
    t.index(['attendance_date']);
  });

  await knex.schema.createTable('leave_requests', (t) => {
    t.increments('id');
    requiredRef(t, 'employee_id', 'employees');
    t.enu('leave_type', ['ANNUAL', 'SICK', 'CASUAL', 'MATERNITY', 'UNPAID', 'OTHER']).notNullable();
    t.date('start_date').notNullable();
    t.date('end_date').notNullable();
    t.smallint('days').unsigned().notNullable();
    t.string('reason', 500);
    t.enu('status', ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).notNullable().defaultTo('PENDING');
    userRef(t, 'reviewed_by');
    t.datetime('reviewed_at').nullable();
    t.string('review_note', 255);
    userRef(t, 'created_by');
    timestamps(knex, t);
    t.index(['employee_id', 'start_date']);
    t.index(['status']);
  });
  await addCheck(knex, 'leave_requests', 'chk_leave_dates', 'end_date >= start_date');
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('leave_requests');
  await knex.schema.dropTableIfExists('attendance');
  await knex.schema.dropTableIfExists('payments');
  await knex.schema.dropTableIfExists('invoice_items');
  await knex.schema.dropTableIfExists('invoices');
};
