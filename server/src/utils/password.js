'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');

const BCRYPT_ROUNDS = 10;

const passwordSchema = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

function verifyPassword(plain, hash) {
  if (!hash) return Promise.resolve(false);
  return bcrypt.compare(plain, hash);
}

/** Random password that satisfies the policy (used for initial/demo accounts). */
function generatePassword(length = 14) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = letters + digits;
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += all[bytes[i] % all.length];
  // guarantee at least one letter and one digit
  out = letters[bytes[0] % letters.length] + digits[bytes[1] % digits.length] + out.slice(2);
  return out;
}

module.exports = { passwordSchema, hashPassword, verifyPassword, generatePassword, BCRYPT_ROUNDS };
