'use strict';

/**
 * Phase 1/2 - Foundation: roles & permissions, organisation (departments,
 * employees), user accounts, sessions, audit log and number sequences.
 */
const { timestamps, userRef, optionalRef, GENDERS, EMPLOYEE_TYPES } = require('../schema-helpers');

exports.up = async function up(knex) {
  await knex.schema.createTable('roles', (t) => {
    t.increments('id');
    t.string('code', 30).notNullable().unique();
    t.string('name', 60).notNullable().unique();
    t.string('description', 255);
    timestamps(knex, t);
  });

  await knex.schema.createTable('permissions', (t) => {
    t.increments('id');
    t.string('code', 60).notNullable().unique();
    t.string('module', 40).notNullable();
    t.string('description', 255);
  });

  await knex.schema.createTable('role_permissions', (t) => {
    t.integer('role_id').unsigned().notNullable().references('id').inTable('roles').onDelete('CASCADE');
    t.integer('permission_id').unsigned().notNullable().references('id').inTable('permissions').onDelete('CASCADE');
    t.primary(['role_id', 'permission_id']);
  });

  await knex.schema.createTable('sequences', (t) => {
    t.string('name', 40).primary();
    t.integer('current_value').unsigned().notNullable().defaultTo(0);
  });

  await knex.schema.createTable('departments', (t) => {
    t.increments('id');
    t.string('code', 20).notNullable().unique();
    t.string('name', 100).notNullable().unique();
    t.string('description', 500);
    t.string('location', 150);
    t.string('phone', 30);
    t.boolean('is_active').notNullable().defaultTo(true);
    timestamps(knex, t);
  });

  await knex.schema.createTable('employees', (t) => {
    t.increments('id');
    t.string('employee_no', 20).notNullable().unique();
    t.string('first_name', 80).notNullable();
    t.string('last_name', 80).notNullable();
    t.enu('gender', GENDERS).nullable();
    t.date('date_of_birth').nullable();
    t.string('nic', 20).nullable().unique();
    t.string('phone', 30);
    t.string('email', 150);
    t.string('address', 255);
    t.string('job_title', 100);
    t.enu('employee_type', EMPLOYEE_TYPES).notNullable();
    optionalRef(t, 'department_id', 'departments', 'RESTRICT');
    t.date('hire_date').nullable();
    t.enu('status', ['ACTIVE', 'ON_LEAVE', 'INACTIVE']).notNullable().defaultTo('ACTIVE');
    timestamps(knex, t);
    t.index(['last_name', 'first_name']);
    t.index(['employee_type']);
    t.index(['status']);
  });

  await knex.schema.createTable('users', (t) => {
    t.increments('id');
    t.string('username', 50).notNullable().unique();
    t.string('email', 150).nullable().unique();
    t.string('full_name', 150).notNullable();
    t.string('password_hash', 100).notNullable();
    t.integer('role_id').unsigned().notNullable().references('id').inTable('roles').onDelete('RESTRICT');
    t.integer('employee_id').unsigned().nullable().unique().references('id').inTable('employees').onDelete('SET NULL');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.boolean('must_change_password').notNullable().defaultTo(false);
    t.datetime('password_changed_at').nullable();
    t.datetime('last_login_at').nullable();
    timestamps(knex, t);
  });

  await knex.schema.createTable('user_sessions', (t) => {
    t.increments('id');
    t.integer('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.specificType('token_hash', 'CHAR(64)').notNullable().unique();
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.datetime('expires_at').notNullable();
    t.datetime('last_activity_at').notNullable();
    t.datetime('revoked_at').nullable();
    t.string('revoke_reason', 30).nullable();
    t.string('ip_address', 45);
    t.string('user_agent', 255);
    t.index(['user_id']);
  });

  await knex.schema.createTable('audit_logs', (t) => {
    t.bigIncrements('id');
    userRef(t, 'user_id');
    t.string('action', 60).notNullable();
    t.string('entity_type', 60).nullable();
    t.string('entity_id', 40).nullable();
    t.json('details').nullable();
    t.string('ip_address', 45);
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    t.index(['entity_type', 'entity_id']);
    t.index(['action']);
    t.index(['created_at']);
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('audit_logs');
  await knex.schema.dropTableIfExists('user_sessions');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('employees');
  await knex.schema.dropTableIfExists('departments');
  await knex.schema.dropTableIfExists('sequences');
  await knex.schema.dropTableIfExists('role_permissions');
  await knex.schema.dropTableIfExists('permissions');
  await knex.schema.dropTableIfExists('roles');
};
