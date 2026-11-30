'use strict';

/** Phase 4/7 - Appointments (+history), outpatient visits, wards and admissions. */
const { timestamps, userRef, requiredRef, optionalRef, addCheck } = require('../schema-helpers');

exports.up = async function up(knex) {
  await knex.schema.createTable('appointments', (t) => {
    t.increments('id');
    t.string('appointment_no', 20).notNullable().unique();
    requiredRef(t, 'patient_id', 'patients');
    requiredRef(t, 'doctor_id', 'doctors');
    t.datetime('start_at').notNullable();
    t.datetime('end_at').notNullable();
    t.string('reason', 255);
    t.enu('status', ['SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).notNullable().defaultTo('SCHEDULED');
    t.string('cancel_reason', 255);
    t.datetime('checked_in_at').nullable();
    t.datetime('completed_at').nullable();
    userRef(t, 'created_by');
    timestamps(knex, t);
    t.index(['doctor_id', 'start_at']);
    t.index(['patient_id', 'start_at']);
    t.index(['start_at']);
    t.index(['status']);
  });
  await addCheck(knex, 'appointments', 'chk_appointments_time', 'end_at > start_at');

  await knex.schema.createTable('appointment_history', (t) => {
    t.increments('id');
    t.integer('appointment_id').unsigned().notNullable().references('id').inTable('appointments').onDelete('CASCADE');
    t.string('action', 30).notNullable();
    t.string('from_status', 20);
    t.string('to_status', 20);
    t.datetime('old_start_at').nullable();
    t.datetime('new_start_at').nullable();
    t.string('note', 255);
    userRef(t, 'changed_by');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['appointment_id']);
  });

  await knex.schema.createTable('outpatient_visits', (t) => {
    t.increments('id');
    t.string('visit_no', 20).notNullable().unique();
    requiredRef(t, 'patient_id', 'patients');
    optionalRef(t, 'doctor_id', 'doctors', 'RESTRICT');
    t.integer('appointment_id').unsigned().nullable().unique().references('id').inTable('appointments').onDelete('SET NULL');
    t.datetime('visit_at').notNullable();
    t.string('reason', 255);
    t.enu('status', ['WAITING', 'IN_CONSULTATION', 'COMPLETED', 'CANCELLED']).notNullable().defaultTo('WAITING');
    t.string('notes', 500);
    userRef(t, 'created_by');
    timestamps(knex, t);
    t.index(['visit_at']);
    t.index(['status']);
  });

  await knex.schema.createTable('wards', (t) => {
    t.increments('id');
    t.string('name', 80).notNullable().unique();
    t.enu('ward_type', ['GENERAL', 'PRIVATE', 'ICU', 'MATERNITY', 'PEDIATRIC', 'SURGICAL', 'OTHER']).notNullable().defaultTo('GENERAL');
    t.decimal('daily_rate', 12, 2).notNullable().defaultTo(0);
    t.smallint('capacity').unsigned().notNullable().defaultTo(1);
    t.boolean('is_active').notNullable().defaultTo(true);
    timestamps(knex, t);
  });

  await knex.schema.createTable('admissions', (t) => {
    t.increments('id');
    t.string('admission_no', 20).notNullable().unique();
    requiredRef(t, 'patient_id', 'patients');
    requiredRef(t, 'doctor_id', 'doctors');
    requiredRef(t, 'ward_id', 'wards');
    t.string('bed_number', 20);
    t.datetime('admitted_at').notNullable();
    t.string('reason', 255).notNullable();
    t.enu('status', ['ADMITTED', 'DISCHARGED']).notNullable().defaultTo('ADMITTED');
    t.datetime('discharged_at').nullable();
    t.text('discharge_summary');
    userRef(t, 'created_by');
    userRef(t, 'discharged_by');
    timestamps(knex, t);
    t.index(['status']);
    t.index(['ward_id', 'status']);
    t.index(['admitted_at']);
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('admissions');
  await knex.schema.dropTableIfExists('wards');
  await knex.schema.dropTableIfExists('outpatient_visits');
  await knex.schema.dropTableIfExists('appointment_history');
  await knex.schema.dropTableIfExists('appointments');
};
