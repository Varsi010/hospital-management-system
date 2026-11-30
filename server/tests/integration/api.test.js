'use strict';

/**
 * End-to-end API tests against a real MySQL test database (DB_NAME_TEST).
 * Requirements: MySQL running and server/.env DB_* credentials allowed to
 * create/drop tables in the test database.
 * Skip with:  set SKIP_DB_TESTS=true   (PowerShell: $env:SKIP_DB_TESTS="true")
 */
const { prepareDatabase, createUser, loginAgent, TEST_PASSWORD } = require('./helpers');
const request = require('supertest');

const describeDb = process.env.SKIP_DB_TESTS === 'true' ? describe.skip : describe;

describeDb('HMS API (integration)', () => {
  let app;
  let db;
  const users = {};
  const agents = {};

  beforeAll(async () => {
    await prepareDatabase();
    // Load the app only after the schema exists.
    db = require('../../src/database/db');
    app = require('../../src/app').createApp();
    users.admin = await createUser(db, 'ADMIN');
    users.doctor = await createUser(db, 'DOCTOR', { withDoctor: true });
    users.nurse = await createUser(db, 'NURSE');
    users.reception = await createUser(db, 'RECEPTIONIST');
    users.lab = await createUser(db, 'LAB_STAFF');
    users.pharmacist = await createUser(db, 'PHARMACIST');
    users.accountant = await createUser(db, 'ACCOUNTANT');
    for (const key of Object.keys(users)) agents[key] = await loginAgent(app, users[key].username);
  });

  afterAll(async () => {
    if (db) await db.destroy();
  });

  /* ---------------- Authentication ---------------- */

  test('health check reports the database as up', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('up');
  });

  test('login fails with a wrong password and records an audit event', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: users.nurse.username, password: 'WrongPass123' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    const audit = await db('audit_logs').where({ action: 'LOGIN_FAILED' }).first();
    expect(audit).toBeTruthy();
  });

  test('login succeeds, sets an httpOnly cookie and /auth/me returns the profile', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ username: users.nurse.username, password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    expect(String(login.headers['set-cookie'])).toMatch(/HttpOnly/i);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.role.code).toBe('NURSE');
    expect(me.body.data.user.permissions).toContain('nursing_notes.create');
  });

  test('passwords are stored as bcrypt hashes', async () => {
    const row = await db('users').where({ id: users.nurse.id }).first('password_hash');
    expect(row.passwordHash).not.toBe(TEST_PASSWORD);
    expect(row.passwordHash.startsWith('$2')).toBe(true);
  });

  test('protected endpoints reject unauthenticated requests', async () => {
    const res = await request(app).get('/api/patients');
    expect(res.status).toBe(401);
  });

  test('logout revokes the session', async () => {
    const agent = await loginAgent(app, users.lab.username);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await agent.post('/api/auth/logout');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  test('password change requires the current password and works', async () => {
    const user = await createUser(db, 'NURSE');
    const agent = await loginAgent(app, user.username);
    const bad = await agent.post('/api/auth/change-password').send({ currentPassword: 'nope1234', newPassword: 'NewPass2026', confirmPassword: 'NewPass2026' });
    expect(bad.status).toBe(400);
    const good = await agent.post('/api/auth/change-password').send({ currentPassword: TEST_PASSWORD, newPassword: 'NewPass2026', confirmPassword: 'NewPass2026' });
    expect(good.status).toBe(200);
    await loginAgent(app, user.username, 'NewPass2026');
  });

  /* ---------------- Authorisation ---------------- */

  test('role permissions are enforced on the backend', async () => {
    expect((await agents.accountant.get('/api/medical-records')).status).toBe(403);
    expect((await agents.lab.post('/api/patients').send({})).status).toBe(403);
    expect((await agents.nurse.get('/api/users')).status).toBe(403);
    expect((await agents.reception.get('/api/billing/invoices')).status).toBe(403);
    expect((await agents.admin.get('/api/users')).status).toBe(200);
    expect((await agents.doctor.get('/api/medical-records')).status).toBe(200);
  });

  /* ---------------- Patients ---------------- */

  let patient;
  test('receptionist registers, searches and updates a patient', async () => {
    const body = { firstName: 'Test', lastName: 'Patient', gender: 'FEMALE', dateOfBirth: '1990-05-10', phone: '0771234567' };
    const created = await agents.reception.post('/api/patients').send(body);
    expect(created.status).toBe(201);
    expect(created.body.data.patientNo).toMatch(/^PAT-\d{4}-\d{6}$/);
    patient = created.body.data;

    const dup = await agents.reception.post('/api/patients').send(body);
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('POSSIBLE_DUPLICATE');

    const search = await agents.reception.get('/api/patients').query({ search: 'Test Patient' });
    expect(search.body.data.some((p) => p.id === patient.id)).toBe(true);

    const updated = await agents.reception.put(`/api/patients/${patient.id}`).send({ ...body, city: 'Kandy' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.city).toBe('Kandy');

    const invalid = await agents.reception.post('/api/patients').send({ firstName: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const audit = await db('audit_logs').where({ action: 'PATIENT_CREATED', entity_id: String(patient.id) }).first();
    expect(audit).toBeTruthy();
  });

  /* ---------------- Appointments ---------------- */

  test('appointments: create, prevent doctor conflicts, reschedule and cancel', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const date = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    const base = { patientId: patient.id, doctorId: users.doctor.doctorId, date, startTime: '10:00', durationMinutes: 15 };

    const first = await agents.reception.post('/api/appointments').send(base);
    expect(first.status).toBe(201);
    expect(first.body.data.status).toBe('SCHEDULED');

    const other = (await agents.reception.post('/api/patients').send({ firstName: 'Second', lastName: 'Person', gender: 'MALE', dateOfBirth: '1985-01-01', phone: '0771111111' })).body.data;
    const clash = await agents.reception.post('/api/appointments').send({ ...base, patientId: other.id, startTime: '10:05' });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe('SCHEDULE_CONFLICT');

    const moved = await agents.reception.put(`/api/appointments/${first.body.data.id}/reschedule`).send({ date, startTime: '11:00', durationMinutes: 15 });
    expect(moved.status).toBe(200);
    expect(moved.body.data.startAt).toContain('11:00');
    expect(moved.body.data.history.map((h) => h.action)).toEqual(['CREATED', 'RESCHEDULED']);

    const cancelled = await agents.reception.post(`/api/appointments/${first.body.data.id}/cancel`).send({ reason: 'Test cancellation' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');

    // the slot is free again
    const rebook = await agents.reception.post('/api/appointments').send({ ...base, patientId: other.id, startTime: '11:00' });
    expect(rebook.status).toBe(201);
  });

  /* ---------------- Medical records ---------------- */

  test('only doctors can write medical records', async () => {
    const body = { patientId: patient.id, visitDate: '2026-01-15', diagnosis: 'Test diagnosis' };
    expect((await agents.nurse.post('/api/medical-records').send(body)).status).toBe(403);
    const created = await agents.doctor.post('/api/medical-records').send(body);
    expect(created.status).toBe(201);
    expect(created.body.data.doctorId).toBe(users.doctor.doctorId);
    expect((await agents.accountant.get(`/api/medical-records/${created.body.data.id}`)).status).toBe(403);
    expect((await agents.nurse.get(`/api/medical-records/${created.body.data.id}`)).status).toBe(200);
  });

  /* ---------------- Laboratory ---------------- */

  test('laboratory request -> sample -> results workflow', async () => {
    const [testId] = await db('lab_tests').insert({ code: 'TFBS', name: 'Test Fasting Sugar', price: '400.00', unit: 'mg/dL' });
    const created = await agents.doctor.post('/api/lab/requests').send({ patientId: patient.id, testIds: [testId] });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    const early = await agents.lab.put(`/api/lab/requests/${id}/results`).send({ items: [{ itemId: created.body.data.items[0].id, resultValue: '90' }] });
    expect(early.status).toBe(409);

    expect((await agents.lab.post(`/api/lab/requests/${id}/collect-sample`).send({})).body.data.status).toBe('SAMPLE_COLLECTED');
    const done = await agents.lab.put(`/api/lab/requests/${id}/results`).send({ items: [{ itemId: created.body.data.items[0].id, resultValue: '90', isAbnormal: false }] });
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('COMPLETED');
    expect(done.body.data.items[0].resultEnteredBy).toBe(users.lab.id);
  });

  /* ---------------- Pharmacy ---------------- */

  test('pharmacy: stock in, dispensing cannot exceed stock and failures roll back', async () => {
    const med = await agents.pharmacist.post('/api/pharmacy/medicines').send({ code: 'TMED1', name: 'Testamol', form: 'TABLET', strength: '500 mg', unit: 'tablet', unitPrice: '5.00', reorderLevel: 20 });
    expect(med.status).toBe(201);
    const medId = med.body.data.id;
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const expiry = `${future.getFullYear()}-06-30`;
    const stocked = await agents.pharmacist.post(`/api/pharmacy/medicines/${medId}/stock-in`).send({ batchNo: 'B1', expiryDate: expiry, quantity: 10 });
    expect(stocked.body.data.stockQuantity).toBe(10);

    const alerts = await agents.pharmacist.get('/api/pharmacy/alerts');
    expect(alerts.body.data.lowStock.some((m) => m.id === medId)).toBe(true);

    const rx = await agents.doctor.post('/api/prescriptions').send({ patientId: patient.id, items: [{ medicineId: medId, dosage: '1', frequency: 'Twice daily', quantity: 15 }] });
    expect(rx.status).toBe(201);
    const itemId = rx.body.data.items[0].id;

    const tooMuch = await agents.pharmacist.post(`/api/prescriptions/${rx.body.data.id}/dispense`).send({ items: [{ prescriptionItemId: itemId, quantity: 15 }] });
    expect(tooMuch.status).toBe(409);
    expect(tooMuch.body.error.code).toBe('INSUFFICIENT_STOCK');
    const afterFail = await agents.pharmacist.get(`/api/pharmacy/medicines/${medId}`);
    expect(afterFail.body.data.stockQuantity).toBe(10);

    const partial = await agents.pharmacist.post(`/api/prescriptions/${rx.body.data.id}/dispense`).send({ items: [{ prescriptionItemId: itemId, quantity: 10 }] });
    expect(partial.status).toBe(200);
    expect(partial.body.data.status).toBe('PARTIALLY_DISPENSED');
    const after = await agents.pharmacist.get(`/api/pharmacy/medicines/${medId}`);
    expect(after.body.data.stockQuantity).toBe(0);
  });

  /* ---------------- Billing ---------------- */

  test('billing: invoice totals, partial payments and outstanding balance', async () => {
    const inv = await agents.accountant.post('/api/billing/invoices').send({
      patientId: patient.id,
      discount: '100.00',
      items: [
        { itemType: 'CONSULTATION', description: 'Consultation', quantity: 1, unitPrice: '700.00' },
        { itemType: 'OTHER', description: 'Dressing', quantity: 2, unitPrice: '150.25' },
      ],
    });
    expect(inv.status).toBe(201);
    expect(inv.body.data.subtotal).toBe('1000.50');
    expect(inv.body.data.total).toBe('900.50');
    const id = inv.body.data.id;

    const p1 = await agents.accountant.post(`/api/billing/invoices/${id}/payments`).send({ amount: '400.50', method: 'CASH' });
    expect(p1.status).toBe(201);
    expect(p1.body.data.invoice.status).toBe('PARTIALLY_PAID');
    expect(p1.body.data.invoice.balance).toBe('500.00');

    const over = await agents.accountant.post(`/api/billing/invoices/${id}/payments`).send({ amount: '600.00', method: 'CASH' });
    expect(over.status).toBe(400);

    const noRef = await agents.accountant.post(`/api/billing/invoices/${id}/payments`).send({ amount: '500.00', method: 'CARD' });
    expect(noRef.status).toBe(400);

    const p2 = await agents.accountant.post(`/api/billing/invoices/${id}/payments`).send({ amount: '500.00', method: 'CARD', transactionRef: 'T123' });
    expect(p2.body.data.invoice.status).toBe('PAID');
    expect(p2.body.data.invoice.balance).toBe('0.00');

    const cancel = await agents.accountant.post(`/api/billing/invoices/${id}/cancel`).send({ reason: 'test' });
    expect(cancel.status).toBe(409);

    expect((await agents.nurse.post(`/api/billing/invoices/${id}/payments`).send({ amount: '1', method: 'CASH' })).status).toBe(403);
  });

  /* ---------------- Admissions ---------------- */

  test('admission and discharge workflow', async () => {
    const ward = await agents.admin.post('/api/admissions/wards').send({ name: 'Test Ward', wardType: 'GENERAL', dailyRate: '3000.00', capacity: 1 });
    expect(ward.status).toBe(201);
    const wardId = ward.body.data.find((w) => w.name === 'Test Ward').id;

    const adm = await agents.reception.post('/api/admissions').send({ patientId: patient.id, doctorId: users.doctor.doctorId, wardId, bedNumber: '1', reason: 'Observation' });
    expect(adm.status).toBe(201);
    const again = await agents.reception.post('/api/admissions').send({ patientId: patient.id, doctorId: users.doctor.doctorId, wardId, reason: 'Again' });
    expect(again.status).toBe(409);

    const discharged = await agents.doctor.post(`/api/admissions/${adm.body.data.id}/discharge`).send({ dischargeSummary: 'Stable, discharged.' });
    expect(discharged.status).toBe(200);
    expect(discharged.body.data.status).toBe('DISCHARGED');

    const unbilled = await agents.accountant.get(`/api/billing/unbilled/${patient.id}`);
    expect(unbilled.body.data.some((c) => c.sourceType === 'ADMISSION' && c.sourceId === adm.body.data.id)).toBe(true);
  });

  /* ---------------- Reports & dashboard ---------------- */

  test('reports validate date filters and respect permissions', async () => {
    const bad = await agents.admin.get('/api/reports/patients').query({ dateFrom: '2026-02-01', dateTo: '2026-01-01' });
    expect(bad.status).toBe(400);
    const good = await agents.admin.get('/api/reports/patients').query({ dateFrom: '2020-01-01', dateTo: '2030-12-31' });
    expect(good.status).toBe(200);
    expect(good.body.data.totals.totalPatients).toBeGreaterThan(0);
    expect((await agents.nurse.get('/api/reports/revenue')).status).toBe(403);
  });

  test('dashboard only returns sections the role may see', async () => {
    const acc = await agents.accountant.get('/api/dashboard/summary');
    expect(acc.body.data.cards.revenue).toBeDefined();
    expect(acc.body.data.cards.laboratory).toBeUndefined();
    const lab = await agents.lab.get('/api/dashboard/summary');
    expect(lab.body.data.cards.laboratory).toBeDefined();
    expect(lab.body.data.cards.revenue).toBeUndefined();
  });

  /* ---------------- User management ---------------- */

  test('admin cannot deactivate their own account; deactivated users cannot log in', async () => {
    const self = await agents.admin.patch(`/api/users/${users.admin.id}/status`).send({ isActive: false });
    expect(self.status).toBe(403);
    const target = await createUser(db, 'NURSE');
    const res = await agents.admin.patch(`/api/users/${target.id}/status`).send({ isActive: false });
    expect(res.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ username: target.username, password: TEST_PASSWORD });
    expect(login.status).toBe(403);
  });
});
