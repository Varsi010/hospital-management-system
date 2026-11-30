'use strict';

/** Phase 3 - Core hospital records: doctors, schedules, patients, patient documents. */
const { timestamps, userRef, requiredRef, GENDERS } = require('../schema-helpers');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

exports.up = async function up(knex) {
  // A doctor is an employee (name/contact/department live on `employees`).
  await knex.schema.createTable('doctors', (t) => {
    t.increments('id');
    t.integer('employee_id').unsigned().notNullable().unique().references('id').inTable('employees').onDelete('RESTRICT');
    t.string('specialization', 120).notNullable();
    t.string('qualifications', 255);
    t.string('license_no', 50).notNullable().unique();
    t.decimal('consultation_fee', 12, 2).notNullable().defaultTo(0);
    t.string('room_no', 20);
    t.boolean('is_active').notNullable().defaultTo(true);
    timestamps(knex, t);
  });

  await knex.schema.createTable('doctor_schedules', (t) => {
    t.increments('id');
    t.integer('doctor_id').unsigned().notNullable().references('id').inTable('doctors').onDelete('CASCADE');
    t.tinyint('day_of_week').unsigned().notNullable(); // 0 = Sunday ... 6 = Saturday
    t.time('start_time').notNullable();
    t.time('end_time').notNullable();
    t.smallint('slot_minutes').unsigned().notNullable().defaultTo(15);
    t.boolean('is_active').notNullable().defaultTo(true);
    timestamps(knex, t);
    t.index(['doctor_id', 'day_of_week']);
  });

  await knex.schema.createTable('patients', (t) => {
    t.increments('id');
    t.string('patient_no', 20).notNullable().unique();
    t.string('first_name', 80).notNullable();
    t.string('last_name', 80).notNullable();
    t.enu('gender', GENDERS).notNullable();
    t.date('date_of_birth').notNullable();
    t.string('nic', 20).nullable().unique();
    t.string('phone', 30).notNullable();
    t.string('email', 150);
    t.string('address', 255);
    t.string('city', 80);
    t.enu('blood_group', BLOOD_GROUPS).nullable();
    t.text('allergies');
    t.string('emergency_contact_name', 150);
    t.string('emergency_contact_phone', 30);
    t.string('emergency_contact_relation', 50);
    t.boolean('is_active').notNullable().defaultTo(true);
    userRef(t, 'created_by');
    userRef(t, 'updated_by');
    timestamps(knex, t);
    t.index(['last_name', 'first_name']);
    t.index(['phone']);
    t.index(['date_of_birth']);
    t.index(['created_at']);
  });

  await knex.schema.createTable('patient_documents', (t) => {
    t.increments('id');
    requiredRef(t, 'patient_id', 'patients');
    t.string('original_name', 255).notNullable();
    t.string('stored_name', 100).notNullable().unique();
    t.string('mime_type', 100).notNullable();
    t.integer('size_bytes').unsigned().notNullable();
    t.string('description', 255);
    userRef(t, 'uploaded_by');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('patient_documents');
  await knex.schema.dropTableIfExists('patients');
  await knex.schema.dropTableIfExists('doctor_schedules');
  await knex.schema.dropTableIfExists('doctors');
};
