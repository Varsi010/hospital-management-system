'use strict';

const { ROLES, PERMISSIONS, ROLE_DEFAULTS, ALL_CODES } = require('../../src/config/permissions');

describe('RBAC configuration', () => {
  test('defines exactly the seven roles from the specification', () => {
    expect(ROLES.map((r) => r.code).sort()).toEqual(
      ['ACCOUNTANT', 'ADMIN', 'DOCTOR', 'LAB_STAFF', 'NURSE', 'PHARMACIST', 'RECEPTIONIST'].sort()
    );
  });

  test('permission codes are unique', () => {
    expect(new Set(ALL_CODES).size).toBe(PERMISSIONS.length);
  });

  test('every role default refers to an existing permission', () => {
    for (const [role, codes] of Object.entries(ROLE_DEFAULTS)) {
      for (const code of codes) {
        expect({ role, code, exists: ALL_CODES.includes(code) }).toEqual({ role, code, exists: true });
      }
    }
  });

  test('every role has a default permission set including the dashboard', () => {
    for (const role of ROLES) {
      expect(ROLE_DEFAULTS[role.code]).toBeDefined();
      expect(ROLE_DEFAULTS[role.code]).toContain('dashboard.view');
    }
  });

  test('clinical writing is restricted to clinical roles', () => {
    expect(ROLE_DEFAULTS.DOCTOR).toContain('medical_records.create');
    expect(ROLE_DEFAULTS.NURSE).not.toContain('medical_records.create');
    expect(ROLE_DEFAULTS.ADMIN).not.toContain('medical_records.create');
    expect(ROLE_DEFAULTS.ACCOUNTANT).not.toContain('medical_records.view');
    expect(ROLE_DEFAULTS.NURSE).toContain('nursing_notes.create');
  });

  test('financial actions are restricted to the accountant by default', () => {
    for (const role of ROLES) {
      const has = ROLE_DEFAULTS[role.code].includes('payments.record');
      expect({ role: role.code, has }).toEqual({ role: role.code, has: role.code === 'ACCOUNTANT' });
    }
  });

  test('administrators can manage users and roles', () => {
    expect(ROLE_DEFAULTS.ADMIN).toEqual(expect.arrayContaining(['users.manage', 'roles.manage', 'audit.view']));
  });
});
