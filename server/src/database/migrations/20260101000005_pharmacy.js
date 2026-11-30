'use strict';

/** Phase 6 - Pharmacy: medicines, batches (expiry), stock movements, prescriptions. */
const { timestamps, userRef, requiredRef, optionalRef } = require('../schema-helpers');

exports.up = async function up(knex) {
  await knex.schema.createTable('medicines', (t) => {
    t.increments('id');
    t.string('code', 20).notNullable().unique();
    t.string('name', 120).notNullable();
    t.string('generic_name', 120);
    t.enu('form', ['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'CREAM', 'DROPS', 'INHALER', 'SACHET', 'OTHER']).notNullable();
    t.string('strength', 50);
    t.string('unit', 20).notNullable(); // dispensing unit, e.g. tablet, bottle
    t.decimal('unit_price', 12, 2).notNullable().defaultTo(0);
    t.integer('reorder_level').unsigned().notNullable().defaultTo(10);
    t.boolean('is_active').notNullable().defaultTo(true);
    timestamps(knex, t);
    t.index(['name']);
  });

  // Stock is held per batch so expiry can be tracked; available stock = SUM of
  // non-expired batch quantities.
  await knex.schema.createTable('medicine_batches', (t) => {
    t.increments('id');
    requiredRef(t, 'medicine_id', 'medicines');
    t.string('batch_no', 50).notNullable();
    t.date('expiry_date').notNullable();
    t.integer('quantity_received').unsigned().notNullable();
    t.integer('quantity_available').unsigned().notNullable();
    t.decimal('cost_price', 12, 2).nullable();
    t.string('supplier', 120);
    t.datetime('received_at').notNullable();
    userRef(t, 'created_by');
    timestamps(knex, t);
    t.unique(['medicine_id', 'batch_no']);
    t.index(['expiry_date']);
  });

  await knex.schema.createTable('stock_movements', (t) => {
    t.bigIncrements('id');
    requiredRef(t, 'medicine_id', 'medicines');
    optionalRef(t, 'batch_id', 'medicine_batches', 'RESTRICT');
    t.enu('movement_type', ['STOCK_IN', 'DISPENSE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'EXPIRED_REMOVAL']).notNullable();
    t.integer('quantity').notNullable(); // positive = in, negative = out
    t.integer('balance_after').notNullable(); // batch balance after the movement
    t.string('reference_type', 30);
    t.integer('reference_id').unsigned();
    t.string('notes', 255);
    userRef(t, 'performed_by');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['medicine_id', 'created_at']);
    t.index(['movement_type']);
    t.index(['created_at']);
  });

  await knex.schema.createTable('prescriptions', (t) => {
    t.increments('id');
    t.string('prescription_no', 20).notNullable().unique();
    requiredRef(t, 'patient_id', 'patients');
    requiredRef(t, 'doctor_id', 'doctors');
    optionalRef(t, 'medical_record_id', 'medical_records');
    t.enu('status', ['PENDING', 'PARTIALLY_DISPENSED', 'DISPENSED', 'CANCELLED']).notNullable().defaultTo('PENDING');
    t.string('notes', 500);
    t.datetime('dispensed_at').nullable();
    userRef(t, 'last_dispensed_by');
    t.string('cancel_reason', 255);
    userRef(t, 'created_by');
    timestamps(knex, t);
    t.index(['status']);
    t.index(['created_at']);
  });

  await knex.schema.createTable('prescription_items', (t) => {
    t.increments('id');
    t.integer('prescription_id').unsigned().notNullable().references('id').inTable('prescriptions').onDelete('CASCADE');
    requiredRef(t, 'medicine_id', 'medicines');
    t.string('dosage', 60).notNullable();
    t.string('frequency', 60).notNullable();
    t.smallint('duration_days').unsigned().nullable();
    t.integer('quantity').unsigned().notNullable();
    t.integer('quantity_dispensed').unsigned().notNullable().defaultTo(0);
    t.decimal('unit_price', 12, 2).notNullable().defaultTo(0); // snapshot for billing
    t.string('instructions', 255);
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('prescription_items');
  await knex.schema.dropTableIfExists('prescriptions');
  await knex.schema.dropTableIfExists('stock_movements');
  await knex.schema.dropTableIfExists('medicine_batches');
  await knex.schema.dropTableIfExists('medicines');
};
