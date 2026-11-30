'use strict';

/**
 * Integration-test helpers. Uses the separate test database (DB_NAME_TEST).
 * The schema is rebuilt from the migrations before the test run.
 */
process.env.NODE_ENV = 'test';

const mysql = require('mysql2/promise');
const knexLib = require('knex');
const request = require('supertest');
const knexConfig = require('../../src/database/knexfile');
const { config } = require('../../src/config/env');
const { hashPassword } = require('../../src/utils/password');

const TEST_PASSWORD = 'TestPass2026';

async function prepareDatabase() {
  const { host, port, user, password, database } = config.db;
  const conn = await mysql.createConnection({ host, port, user, password });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.end();

  const k = knexLib(knexConfig);
  try {
    await k.migrate.rollback(undefined, true);
    await k.migrate.latest();
    await k.seed.run({ specific: '01_roles_permissions.js' });
  } finally {
    await k.destroy();
  }
}

/** Creates a user with the given role (and an optional linked doctor profile). */
async function createUser(db, roleCode, { withDoctor = false, username } = {}) {
  const role = await db('roles').where({ code: roleCode }).first('id');
  const name = username || `${roleCode.toLowerCase()}_${Math.random().toString(36).slice(2, 8)}`;
  let employeeId = null;
  let doctorId = null;
  if (withDoctor) {
    let dept = await db('departments').where({ code: 'TST' }).first('id');
    if (!dept) {
      const [deptId] = await db('departments').insert({ code: 'TST', name: 'Test Department' });
      dept = { id: deptId };
    }
    [employeeId] = await db('employees').insert({
      employee_no: `T-${name}`.slice(0, 20),
      first_name: 'Test',
      last_name: name,
      employee_type: 'DOCTOR',
      department_id: dept.id,
    });
    [doctorId] = await db('doctors').insert({
      employee_id: employeeId,
      specialization: 'General',
      license_no: `LIC-${name}`.slice(0, 50),
      consultation_fee: '2000.00',
    });
  }
  const [id] = await db('users').insert({
    username: name,
    full_name: `Test ${roleCode}`,
    password_hash: await hashPassword(TEST_PASSWORD),
    role_id: role.id,
    employee_id: employeeId,
    is_active: true,
    must_change_password: false,
  });
  return { id, username: name, doctorId, employeeId };
}

/** Returns a supertest agent that is signed in (session cookie kept). */
async function loginAgent(app, username, password = TEST_PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ username, password });
  if (res.status !== 200) throw new Error(`Login failed for ${username}: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

module.exports = { prepareDatabase, createUser, loginAgent, TEST_PASSWORD };
