'use strict';

/** Shared column helpers for migrations (kept outside the migrations folder). */

function timestamps(knex, t) {
  t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  t.timestamp('updated_at').notNullable().defaultTo(knex.raw('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'));
}

/** Nullable FK to users (who performed an action). History is kept if a user is removed. */
function userRef(t, column) {
  t.integer(column).unsigned().nullable().references('id').inTable('users').onDelete('SET NULL');
}

/** Required FK with RESTRICT delete behaviour (protects clinical/financial history). */
function requiredRef(t, column, table) {
  t.integer(column).unsigned().notNullable().references('id').inTable(table).onDelete('RESTRICT');
}

function optionalRef(t, column, table, onDelete = 'SET NULL') {
  t.integer(column).unsigned().nullable().references('id').inTable(table).onDelete(onDelete);
}

/** Adds a CHECK constraint (enforced on MySQL 8.0.16+, ignored on older versions). */
async function addCheck(knex, table, name, expression) {
  await knex.raw(`ALTER TABLE ?? ADD CONSTRAINT ?? CHECK (${expression})`, [table, name]);
}

const GENDERS = ['MALE', 'FEMALE', 'OTHER'];
const EMPLOYEE_TYPES = ['ADMINISTRATOR', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_STAFF', 'PHARMACIST', 'ACCOUNTANT', 'OTHER'];

module.exports = { timestamps, userRef, requiredRef, optionalRef, addCheck, GENDERS, EMPLOYEE_TYPES };
