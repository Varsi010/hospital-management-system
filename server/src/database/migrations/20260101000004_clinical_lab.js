'use strict';

/** Phase 5 - Medical records, nursing observations and laboratory. */
const { timestamps, userRef, requiredRef, optionalRef } = require('../schema-helpers');

exports.up = async function up(knex) {
  await knex.schema.createTable('medical_records', (t) => {
    t.increments('id');
    requiredRef(t, 'patient_id', 'patients');
    requiredRef(t, 'doctor_id', 'doctors');
    optionalRef(t, 'appointment_id', 'appointments');
    optionalRef(t, 'admission_id', 'admissions');
    t.date('visit_date').notNullable();
    t.string('chief_complaint', 500);
    t.string('diagnosis', 500).notNullable();
    t.text('treatment');
    t.text('clinical_notes');
    t.date('follow_up_date').nullable();
    userRef(t, 'created_by');
    userRef(t, 'updated_by');
    timestamps(knex, t);
    t.index(['patient_id', 'visit_date']);
    t.index(['visit_date']);
  });

  await knex.schema.createTable('nursing_notes', (t) => {
    t.increments('id');
    requiredRef(t, 'patient_id', 'patients');
    optionalRef(t, 'admission_id', 'admissions');
    t.decimal('temperature', 4, 1).nullable(); // degrees Celsius
    t.smallint('pulse').unsigned().nullable();
    t.smallint('bp_systolic').unsigned().nullable();
    t.smallint('bp_diastolic').unsigned().nullable();
    t.smallint('respiratory_rate').unsigned().nullable();
    t.tinyint('spo2').unsigned().nullable();
    t.text('notes').notNullable();
    t.datetime('recorded_at').notNullable();
    userRef(t, 'recorded_by');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['patient_id', 'recorded_at']);
  });

  await knex.schema.createTable('lab_tests', (t) => {
    t.increments('id');
    t.string('code', 20).notNullable().unique();
    t.string('name', 120).notNullable().unique();
    t.string('category', 60);
    t.string('sample_type', 60);
    t.string('unit', 30);
    t.string('reference_range', 120);
    t.decimal('price', 12, 2).notNullable().defaultTo(0);
    t.boolean('is_active').notNullable().defaultTo(true);
    timestamps(knex, t);
  });

  await knex.schema.createTable('lab_requests', (t) => {
    t.increments('id');
    t.string('request_no', 20).notNullable().unique();
    requiredRef(t, 'patient_id', 'patients');
    requiredRef(t, 'doctor_id', 'doctors');
    optionalRef(t, 'medical_record_id', 'medical_records');
    t.enu('priority', ['ROUTINE', 'URGENT']).notNullable().defaultTo('ROUTINE');
    t.enu('status', ['REQUESTED', 'SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).notNullable().defaultTo('REQUESTED');
    t.string('clinical_notes', 500);
    t.datetime('sample_collected_at').nullable();
    userRef(t, 'sample_collected_by');
    t.string('sample_notes', 255);
    t.datetime('completed_at').nullable();
    t.string('cancel_reason', 255);
    userRef(t, 'requested_by');
    timestamps(knex, t);
    t.index(['status']);
    t.index(['created_at']);
  });

  await knex.schema.createTable('lab_request_items', (t) => {
    t.increments('id');
    t.integer('lab_request_id').unsigned().notNullable().references('id').inTable('lab_requests').onDelete('CASCADE');
    requiredRef(t, 'lab_test_id', 'lab_tests');
    t.decimal('price', 12, 2).notNullable().defaultTo(0); // price snapshot at request time
    t.enu('status', ['PENDING', 'COMPLETED']).notNullable().defaultTo('PENDING');
    t.string('result_value', 255);
    t.string('result_unit', 30);
    t.string('reference_range', 120);
    t.string('result_notes', 500);
    t.boolean('is_abnormal').notNullable().defaultTo(false);
    userRef(t, 'result_entered_by');
    t.datetime('result_entered_at').nullable();
    userRef(t, 'result_updated_by');
    t.datetime('result_updated_at').nullable();
    timestamps(knex, t);
    t.unique(['lab_request_id', 'lab_test_id']);
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('lab_request_items');
  await knex.schema.dropTableIfExists('lab_requests');
  await knex.schema.dropTableIfExists('lab_tests');
  await knex.schema.dropTableIfExists('nursing_notes');
  await knex.schema.dropTableIfExists('medical_records');
};
