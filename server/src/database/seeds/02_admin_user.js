'use strict';

/**
 * Creates the initial administrator account from environment variables.
 * No default password is hard-coded: if ADMIN_PASSWORD is empty a random one
 * is generated, printed once, and must be changed at first login.
 */
const { config } = require('../../config/env');
const { hashPassword, generatePassword, passwordSchema } = require('../../utils/password');

exports.seed = async function seed(knex) {
  const { adminUsername, adminEmail, adminFullName, adminPassword } = config.seed;
  const username = String(adminUsername).trim().toLowerCase();

  const existing = await knex('users').where({ username }).first('id');
  if (existing) {
    console.log(`Administrator "${username}" already exists - skipping.`);
    return;
  }

  if (adminPassword) {
    const check = passwordSchema.safeParse(adminPassword);
    if (!check.success) {
      throw new Error(`ADMIN_PASSWORD does not meet the password policy: ${check.error.issues.map((i) => i.message).join('; ')}`);
    }
  }

  const role = await knex('roles').where({ code: 'ADMIN' }).first('id');
  if (!role) throw new Error('ADMIN role missing - run the roles seed first.');

  const generated = !adminPassword;
  const password = adminPassword || generatePassword();
  await knex('users').insert({
    username,
    email: adminEmail ? adminEmail.toLowerCase() : null,
    full_name: adminFullName || 'System Administrator',
    password_hash: await hashPassword(password),
    role_id: role.id,
    is_active: true,
    must_change_password: generated,
  });

  console.log('');
  console.log('==============================================================');
  console.log(' Initial administrator account created');
  console.log(`   Username: ${username}`);
  if (generated) {
    console.log(`   Temporary password: ${password}`);
    console.log('   (shown only once - you must change it at first login)');
  } else {
    console.log('   Password: the value of ADMIN_PASSWORD in server/.env');
  }
  console.log('==============================================================');
  console.log('');
};
