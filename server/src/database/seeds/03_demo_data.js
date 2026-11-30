'use strict';

/**
 * FICTIONAL demo data for the academic demonstration. All names, numbers and
 * clinical details are invented. Runs only when SEED_DEMO_DATA=true and the
 * patients table is empty. Data is generated relative to "today" so that the
 * dashboard and reports show meaningful figures.
 */
const { config } = require('../../config/env');
const { hashPassword, generatePassword } = require('../../utils/password');
const { nextNumber } = require('../../utils/sequence');
const { toCents, fromCents } = require('../../utils/money');
const { toSqlDate, toSqlDateTime, addDays, addMinutes, parseSqlDateTime, pad } = require('../../utils/dates');

// Deterministic pseudo-random generator (same data on every fresh seed).
let seedValue = 20260101;
function rand() {
  seedValue = (seedValue * 16807) % 2147483647;
  return (seedValue - 1) / 2147483646;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));

const DEPARTMENTS = [
  ['GEN', 'General Medicine', 'OPD Block A, Ground Floor'],
  ['CARD', 'Cardiology', 'Block B, 1st Floor'],
  ['PED', 'Paediatrics', 'Block C, Ground Floor'],
  ['ORTH', 'Orthopaedics', 'Block B, 2nd Floor'],
  ['OBG', 'Obstetrics & Gynaecology', 'Block D, 1st Floor'],
  ['ER', 'Emergency', 'Main Building, Ground Floor'],
  ['NURS', 'Nursing', 'Main Building'],
  ['LAB', 'Laboratory', 'Main Building, Lower Ground'],
  ['PHARM', 'Pharmacy', 'Main Building, Ground Floor'],
  ['ADM', 'Administration', 'Admin Block'],
  ['FIN', 'Finance', 'Admin Block'],
];

const DOCTORS = [
  { first: 'Amara', last: 'Wijesinghe', gender: 'FEMALE', dept: 'GEN', spec: 'General Physician', qual: 'MBBS, MD', fee: '2500.00', room: 'A-101', username: 'doctor' },
  { first: 'Kavindu', last: 'Jayawardena', gender: 'MALE', dept: 'CARD', spec: 'Cardiologist', qual: 'MBBS, MD (Cardiology)', fee: '4500.00', room: 'B-110' },
  { first: 'Ishara', last: 'Perera', gender: 'FEMALE', dept: 'PED', spec: 'Paediatrician', qual: 'MBBS, DCH, MD', fee: '3000.00', room: 'C-005' },
  { first: 'Ruwan', last: 'Senanayake', gender: 'MALE', dept: 'ORTH', spec: 'Orthopaedic Surgeon', qual: 'MBBS, MS (Ortho)', fee: '4000.00', room: 'B-204' },
  { first: 'Dilani', last: 'Gunawardena', gender: 'FEMALE', dept: 'OBG', spec: 'Obstetrician & Gynaecologist', qual: 'MBBS, MS (O&G)', fee: '3500.00', room: 'D-102' },
  { first: 'Sanjeewa', last: 'Bandara', gender: 'MALE', dept: 'ER', spec: 'Emergency Physician', qual: 'MBBS, MD (Emergency Medicine)', fee: '2000.00', room: 'ER-1' },
];

const STAFF = [
  { first: 'Nadeesha', last: 'Silva', gender: 'FEMALE', type: 'NURSE', dept: 'NURS', title: 'Nursing Officer', username: 'nurse', role: 'NURSE' },
  { first: 'Chamari', last: 'Herath', gender: 'FEMALE', type: 'NURSE', dept: 'NURS', title: 'Nursing Officer' },
  { first: 'Tharindu', last: 'Weerasekara', gender: 'MALE', type: 'NURSE', dept: 'NURS', title: 'Nursing Officer' },
  { first: 'Sachini', last: 'Abeysekara', gender: 'FEMALE', type: 'RECEPTIONIST', dept: 'ADM', title: 'Front Office Executive', username: 'reception', role: 'RECEPTIONIST' },
  { first: 'Lahiru', last: 'Madushanka', gender: 'MALE', type: 'RECEPTIONIST', dept: 'ADM', title: 'Front Office Executive' },
  { first: 'Pradeep', last: 'Kumara', gender: 'MALE', type: 'LAB_STAFF', dept: 'LAB', title: 'Medical Laboratory Technologist', username: 'lab', role: 'LAB_STAFF' },
  { first: 'Hiruni', last: 'Dissanayake', gender: 'FEMALE', type: 'LAB_STAFF', dept: 'LAB', title: 'Medical Laboratory Technologist' },
  { first: 'Asanka', last: 'Rathnayake', gender: 'MALE', type: 'PHARMACIST', dept: 'PHARM', title: 'Pharmacist', username: 'pharmacist', role: 'PHARMACIST' },
  { first: 'Malsha', last: 'Ekanayake', gender: 'FEMALE', type: 'ACCOUNTANT', dept: 'FIN', title: 'Accountant', username: 'accountant', role: 'ACCOUNTANT' },
  { first: 'Gayan', last: 'Liyanage', gender: 'MALE', type: 'ADMINISTRATOR', dept: 'ADM', title: 'Administrative Officer' },
];

const MALE_NAMES = ['Kasun', 'Nuwan', 'Chathura', 'Dinesh', 'Mahesh', 'Ravindu', 'Supun', 'Janith', 'Pasindu', 'Heshan', 'Isuru', 'Dulaj', 'Thilina', 'Ashen', 'Yasiru'];
const FEMALE_NAMES = ['Sanduni', 'Nethmi', 'Kavisha', 'Dulani', 'Hasini', 'Tharushi', 'Piumi', 'Sewwandi', 'Madhavi', 'Anjali', 'Ishani', 'Nimesha', 'Chalani', 'Oshadi', 'Ruvini'];
const LAST_NAMES = ['Fernando', 'De Silva', 'Wickramasinghe', 'Jayasuriya', 'Karunaratne', 'Samarasinghe', 'Ranasinghe', 'Mendis', 'Pathirana', 'Wijeratne', 'Gamage', 'Hettiarachchi', 'Kodikara', 'Munasinghe', 'Siriwardena'];
const CITIES = ['Colombo', 'Kandy', 'Galle', 'Negombo', 'Kurunegala', 'Matara', 'Gampaha', 'Ratnapura', 'Badulla', 'Kalutara'];
const BLOOD = ['A+', 'B+', 'O+', 'AB+', 'O-', 'A-', null];
const ALLERGIES = [null, null, null, 'Penicillin', 'Sulfa drugs', 'Peanuts', null, 'Dust mites'];

const WARDS = [
  ['General Ward A', 'GENERAL', '3500.00', 20],
  ['General Ward B', 'GENERAL', '3500.00', 20],
  ['Private Rooms', 'PRIVATE', '12000.00', 8],
  ['Intensive Care Unit', 'ICU', '25000.00', 6],
  ['Maternity Ward', 'MATERNITY', '5000.00', 10],
  ['Paediatric Ward', 'PEDIATRIC', '4000.00', 12],
];

const LAB_TESTS = [
  ['FBC', 'Full Blood Count', 'Haematology', 'Blood (EDTA)', null, 'See report', '1200.00'],
  ['FBS', 'Fasting Blood Sugar', 'Biochemistry', 'Blood (Fluoride)', 'mg/dL', '70 - 100', '400.00'],
  ['LIPID', 'Lipid Profile', 'Biochemistry', 'Serum', 'mg/dL', 'Total cholesterol < 200', '2500.00'],
  ['LFT', 'Liver Function Test', 'Biochemistry', 'Serum', null, 'See report', '3000.00'],
  ['CREAT', 'Serum Creatinine', 'Biochemistry', 'Serum', 'mg/dL', '0.6 - 1.2', '800.00'],
  ['UFR', 'Urine Full Report', 'Clinical Pathology', 'Urine', null, 'See report', '500.00'],
  ['HBA1C', 'HbA1c', 'Biochemistry', 'Blood (EDTA)', '%', '4.0 - 5.6', '2800.00'],
  ['TSH', 'Thyroid Stimulating Hormone', 'Endocrinology', 'Serum', 'mIU/L', '0.4 - 4.0', '3200.00'],
  ['CRP', 'C-Reactive Protein', 'Immunology', 'Serum', 'mg/L', '< 5', '1500.00'],
  ['NS1', 'Dengue NS1 Antigen', 'Serology', 'Serum', null, 'Negative', '2500.00'],
];

// code, name, generic, form, strength, unit, price, reorder, batches [batchNo, expiryOffsetDays, qty]
const MEDICINES = [
  ['MED001', 'Paracetamol', 'Paracetamol', 'TABLET', '500 mg', 'tablet', '5.00', 200, [['PCM-2401', 420, 1500], ['PCM-2402', 90, 300]]],
  ['MED002', 'Amoxicillin', 'Amoxicillin', 'CAPSULE', '500 mg', 'capsule', '18.00', 100, [['AMX-2410', 300, 600]]],
  ['MED003', 'Metformin', 'Metformin Hydrochloride', 'TABLET', '500 mg', 'tablet', '8.00', 150, [['MTF-2405', 365, 900]]],
  ['MED004', 'Atorvastatin', 'Atorvastatin', 'TABLET', '20 mg', 'tablet', '25.00', 100, [['ATV-2407', 500, 400]]],
  ['MED005', 'Omeprazole', 'Omeprazole', 'CAPSULE', '20 mg', 'capsule', '12.00', 100, [['OMP-2403', 45, 250], ['OMP-2409', 400, 300]]],
  ['MED006', 'Salbutamol Inhaler', 'Salbutamol', 'INHALER', '100 mcg/dose', 'inhaler', '950.00', 10, [['SAL-2406', 250, 8]]],
  ['MED007', 'Cetirizine', 'Cetirizine Hydrochloride', 'TABLET', '10 mg', 'tablet', '6.00', 100, [['CTZ-2402', 330, 500]]],
  ['MED008', 'Losartan', 'Losartan Potassium', 'TABLET', '50 mg', 'tablet', '15.00', 100, [['LOS-2408', 380, 450]]],
  ['MED009', 'ORS Sachet', 'Oral Rehydration Salts', 'SACHET', '20.5 g', 'sachet', '45.00', 50, [['ORS-2311', -20, 40], ['ORS-2404', 200, 150]]],
  ['MED010', 'Amlodipine', 'Amlodipine Besylate', 'TABLET', '5 mg', 'tablet', '10.00', 100, [['AML-2405', 410, 500]]],
  ['MED011', 'Ibuprofen', 'Ibuprofen', 'TABLET', '400 mg', 'tablet', '9.00', 100, [['IBU-2404', 280, 400]]],
  ['MED012', 'Azithromycin', 'Azithromycin', 'TABLET', '500 mg', 'tablet', '85.00', 30, [['AZI-2310', -10, 15]]],
  ['MED013', 'Paracetamol Syrup', 'Paracetamol', 'SYRUP', '120 mg/5 mL', 'bottle', '280.00', 20, [['PCS-2402', 30, 35]]],
  ['MED014', 'Soluble Insulin', 'Human Insulin', 'INJECTION', '100 IU/mL', 'vial', '1850.00', 10, [['INS-2408', 150, 25]]],
];

const CLINICAL = [
  { complaint: 'Fever and sore throat for 3 days', diagnosis: 'Acute upper respiratory tract infection', meds: ['MED001', 'MED007'], labs: ['FBC', 'CRP'] },
  { complaint: 'Routine blood pressure review', diagnosis: 'Essential hypertension - follow-up', meds: ['MED008', 'MED010'], labs: ['CREAT', 'LIPID'] },
  { complaint: 'Diabetes clinic review', diagnosis: 'Type 2 diabetes mellitus - review', meds: ['MED003', 'MED004'], labs: ['FBS', 'HBA1C'] },
  { complaint: 'High fever with body aches', diagnosis: 'Viral fever', meds: ['MED001', 'MED009'], labs: ['FBC', 'NS1'] },
  { complaint: 'Upper abdominal pain after meals', diagnosis: 'Acute gastritis', meds: ['MED005'], labs: [] },
  { complaint: 'Sneezing and runny nose', diagnosis: 'Allergic rhinitis', meds: ['MED007'], labs: [] },
  { complaint: 'Lower back pain for one week', diagnosis: 'Mechanical lower back pain', meds: ['MED011'], labs: [] },
  { complaint: 'Wheezing and shortness of breath', diagnosis: 'Mild asthma exacerbation', meds: ['MED006'], labs: ['FBC'] },
  { complaint: 'Tiredness and weight gain', diagnosis: 'Suspected hypothyroidism - for evaluation', meds: [], labs: ['TSH', 'FBC'] },
  { complaint: 'Productive cough', diagnosis: 'Acute bronchitis', meds: ['MED012', 'MED001'], labs: ['FBC'] },
];

exports.seed = async function seed(knex) {
  if (!config.seed.demoData) {
    console.log('SEED_DEMO_DATA is false - skipping demo data.');
    return;
  }
  const existing = await knex('patients').count({ c: '*' }).first();
  if (Number(existing.c) > 0) {
    console.log('Patients already exist - skipping demo data (run "npm run db:reset" for a fresh demo database).');
    return;
  }

  const admin = await knex('users').where({ username: String(config.seed.adminUsername).toLowerCase() }).first('id');
  const systemUserId = admin ? admin.id : null;
  const demoPassword = config.seed.demoPassword || generatePassword();
  const demoHash = await hashPassword(demoPassword);
  const roles = Object.fromEntries((await knex('roles').select('id', 'code')).map((r) => [r.code, r.id]));
  const now = new Date();
  const today = toSqlDate(now);
  const createdUsers = [];

  await knex.transaction(async (trx) => {
    /* ---------------- Departments ---------------- */
    const dept = {};
    for (const [code, name, location] of DEPARTMENTS) {
      const [id] = await trx('departments').insert({ code, name, location, phone: `+94 11 2${randInt(100000, 999999)}`, description: `${name} department (demo).` });
      dept[code] = id;
    }

    /* ---------------- Employees, doctors, users ---------------- */
    async function addEmployee(e, type, jobTitle) {
      const employeeNo = await nextNumber(trx, 'EMP', { yearly: false, pad: 5 });
      const [id] = await trx('employees').insert({
        employee_no: employeeNo,
        first_name: e.first,
        last_name: e.last,
        gender: e.gender,
        date_of_birth: `${randInt(1970, 1998)}-${pad(randInt(1, 12))}-${pad(randInt(1, 28))}`,
        phone: `07${randInt(10000000, 99999999)}`,
        email: `${e.first}.${e.last}`.toLowerCase().replace(/\s+/g, '') + '@demo-hospital.example',
        address: `${randInt(1, 250)} Demo Lane, ${pick(CITIES)}`,
        job_title: jobTitle,
        employee_type: type,
        department_id: dept[e.dept],
        hire_date: toSqlDate(addDays(now, -randInt(200, 3000))),
        status: 'ACTIVE',
      });
      return id;
    }

    async function addUser(username, fullName, roleCode, employeeId) {
      await trx('users').insert({
        username,
        email: `${username}@demo-hospital.example`,
        full_name: fullName,
        password_hash: demoHash,
        role_id: roles[roleCode],
        employee_id: employeeId,
        is_active: true,
        must_change_password: false,
      });
      createdUsers.push({ username, role: roleCode });
    }

    const doctors = [];
    for (const d of DOCTORS) {
      const employeeId = await addEmployee(d, 'DOCTOR', `Doctor - ${d.spec}`);
      const [id] = await trx('doctors').insert({
        employee_id: employeeId,
        specialization: d.spec,
        qualifications: d.qual,
        license_no: `SLMC-${randInt(10000, 99999)}`,
        consultation_fee: d.fee,
        room_no: d.room,
        is_active: true,
      });
      doctors.push({ id, ...d });
      if (d.username) await addUser(d.username, `Dr. ${d.first} ${d.last}`, 'DOCTOR', employeeId);
      // Weekly schedule: Mon-Fri mornings and afternoons, Saturday morning for some doctors.
      const blocks = [];
      for (let day = 1; day <= 5; day += 1) {
        blocks.push({ day, start: '08:00:00', end: '12:00:00' });
        blocks.push({ day, start: '14:00:00', end: '17:00:00' });
      }
      if (rand() > 0.5) blocks.push({ day: 6, start: '08:00:00', end: '12:00:00' });
      await trx('doctor_schedules').insert(
        blocks.map((b) => ({ doctor_id: id, day_of_week: b.day, start_time: b.start, end_time: b.end, slot_minutes: 15, is_active: true }))
      );
    }

    const employees = [];
    for (const s of STAFF) {
      const id = await addEmployee(s, s.type, s.title);
      employees.push(id);
      if (s.username) await addUser(s.username, `${s.first} ${s.last}`, s.role, id);
    }

    /* ---------------- Patients ---------------- */
    const patients = [];
    for (let i = 0; i < 36; i += 1) {
      const gender = i % 2 === 0 ? 'FEMALE' : 'MALE';
      const first = gender === 'FEMALE' ? pick(FEMALE_NAMES) : pick(MALE_NAMES);
      const last = pick(LAST_NAMES);
      const year = i % 7 === 0 ? randInt(2012, 2022) : randInt(1948, 2004);
      const createdAt = toSqlDateTime(addMinutes(addDays(now, -randInt(1, 75)), -randInt(0, 600)));
      const patientNo = await nextNumber(trx, 'PAT');
      const [id] = await trx('patients').insert({
        patient_no: patientNo,
        first_name: first,
        last_name: last,
        gender,
        date_of_birth: `${year}-${pad(randInt(1, 12))}-${pad(randInt(1, 28))}`,
        nic: year < 2006 ? `${year}${String(randInt(10000, 99999))}${pad(i)}` : null,
        phone: `07${randInt(10000000, 99999999)}`,
        email: rand() > 0.5 ? `${first}.${last}${i}`.toLowerCase().replace(/\s+/g, '') + '@mail.example' : null,
        address: `${randInt(1, 300)} ${pick(['Temple Road', 'Lake Drive', 'Station Road', 'Hill Street', 'Main Street'])}`,
        city: pick(CITIES),
        blood_group: pick(BLOOD),
        allergies: pick(ALLERGIES),
        emergency_contact_name: `${pick([...MALE_NAMES, ...FEMALE_NAMES])} ${last}`,
        emergency_contact_phone: `07${randInt(10000000, 99999999)}`,
        emergency_contact_relation: pick(['Spouse', 'Parent', 'Sibling', 'Child']),
        is_active: true,
        created_by: systemUserId,
        created_at: createdAt,
      });
      patients.push({ id, patientNo, first, last });
    }

    /* ---------------- Wards ---------------- */
    const wards = [];
    for (const [name, type, rate, capacity] of WARDS) {
      const [id] = await trx('wards').insert({ name, ward_type: type, daily_rate: rate, capacity, is_active: true });
      wards.push({ id, name, rate });
    }

    /* ---------------- Lab tests ---------------- */
    const labTests = {};
    for (const [code, name, category, sample, unit, range, price] of LAB_TESTS) {
      const [id] = await trx('lab_tests').insert({ code, name, category, sample_type: sample, unit, reference_range: range, price, is_active: true });
      labTests[code] = { id, name, price, unit, range };
    }

    /* ---------------- Medicines & stock ---------------- */
    const medicines = {};
    for (const [code, name, generic, form, strength, unit, price, reorder, batches] of MEDICINES) {
      const [id] = await trx('medicines').insert({ code, name, generic_name: generic, form, strength, unit, unit_price: price, reorder_level: reorder, is_active: true });
      medicines[code] = { id, name, price, batches: [] };
      for (const [batchNo, expiryOffset, qty] of batches) {
        const receivedAt = toSqlDateTime(addDays(now, -randInt(40, 120)));
        const [batchId] = await trx('medicine_batches').insert({
          medicine_id: id,
          batch_no: batchNo,
          expiry_date: toSqlDate(addDays(now, expiryOffset)),
          quantity_received: qty,
          quantity_available: qty,
          cost_price: fromCents(Math.round(toCents(price) * 0.7)),
          supplier: pick(['Demo Pharma Distributors', 'Example Medical Supplies', 'Sample Healthcare Ltd']),
          received_at: receivedAt,
          created_by: systemUserId,
        });
        await trx('stock_movements').insert({
          medicine_id: id,
          batch_id: batchId,
          movement_type: 'STOCK_IN',
          quantity: qty,
          balance_after: qty,
          reference_type: 'BATCH',
          reference_id: batchId,
          notes: 'Opening stock (demo)',
          performed_by: systemUserId,
          created_at: receivedAt,
        });
        medicines[code].batches.push({ id: batchId, expiry: toSqlDate(addDays(now, expiryOffset)), available: qty });
      }
    }

    // In-memory FEFO dispensing for the seed (mirrors the service logic).
    async function seedDispense(code, quantity, prescriptionId, prescriptionNo, at) {
      const med = medicines[code];
      const usable = med.batches.filter((b) => b.expiry >= today && b.available > 0).sort((a, b) => a.expiry.localeCompare(b.expiry));
      if (usable.reduce((s, b) => s + b.available, 0) < quantity) return false;
      let remaining = quantity;
      for (const b of usable) {
        if (remaining <= 0) break;
        const take = Math.min(b.available, remaining);
        b.available -= take;
        remaining -= take;
        await trx('medicine_batches').where({ id: b.id }).update({ quantity_available: b.available });
        await trx('stock_movements').insert({
          medicine_id: med.id,
          batch_id: b.id,
          movement_type: 'DISPENSE',
          quantity: -take,
          balance_after: b.available,
          reference_type: 'PRESCRIPTION',
          reference_id: prescriptionId,
          notes: prescriptionNo,
          performed_by: systemUserId,
          created_at: at,
        });
      }
      return true;
    }

    /* ---------------- Appointments + clinical workflow ---------------- */
    let patientCursor = 0;
    const completedAppointments = [];
    for (let offset = -21; offset <= 7; offset += 1) {
      const date = addDays(now, offset);
      const dow = date.getDay();
      if (dow === 0 || dow === 6) continue;
      const dateStr = toSqlDate(date);
      for (const doctor of doctors) {
        const count = randInt(2, 4);
        for (let k = 0; k < count; k += 1) {
          const patient = patients[patientCursor % patients.length];
          patientCursor += 1;
          const start = parseSqlDateTime(`${dateStr} ${pad(8 + Math.floor(k / 2))}:${k % 2 === 0 ? '00' : '30'}:00`);
          const end = addMinutes(start, 15);
          let status = 'SCHEDULED';
          if (offset < 0) {
            const r = rand();
            status = r < 0.78 ? 'COMPLETED' : r < 0.9 ? 'CANCELLED' : 'NO_SHOW';
          } else if (offset === 0 && k === 0) {
            status = 'CHECKED_IN';
          }
          const appointmentNo = await nextNumber(trx, 'APT');
          const startAt = toSqlDateTime(start);
          const createdAt = toSqlDateTime(addDays(start, -randInt(1, 6)));
          const clinical = pick(CLINICAL);
          const [apptId] = await trx('appointments').insert({
            appointment_no: appointmentNo,
            patient_id: patient.id,
            doctor_id: doctor.id,
            start_at: startAt,
            end_at: toSqlDateTime(end),
            reason: clinical.complaint,
            status,
            cancel_reason: status === 'CANCELLED' ? 'Patient requested cancellation' : null,
            checked_in_at: ['CHECKED_IN', 'COMPLETED'].includes(status) ? toSqlDateTime(addMinutes(start, -10)) : null,
            completed_at: status === 'COMPLETED' ? toSqlDateTime(addMinutes(start, 20)) : null,
            created_by: systemUserId,
            created_at: createdAt,
          });
          await trx('appointment_history').insert({ appointment_id: apptId, action: 'CREATED', to_status: 'SCHEDULED', new_start_at: startAt, changed_by: systemUserId, created_at: createdAt });
          if (status !== 'SCHEDULED') {
            await trx('appointment_history').insert({ appointment_id: apptId, action: status, from_status: 'SCHEDULED', to_status: status, changed_by: systemUserId });
          }
          if (['CHECKED_IN', 'COMPLETED'].includes(status)) {
            const visitNo = await nextNumber(trx, 'OPD');
            await trx('outpatient_visits').insert({
              visit_no: visitNo,
              patient_id: patient.id,
              doctor_id: doctor.id,
              appointment_id: apptId,
              visit_at: toSqlDateTime(addMinutes(start, -10)),
              reason: clinical.complaint,
              status: status === 'COMPLETED' ? 'COMPLETED' : 'WAITING',
              created_by: systemUserId,
            });
          }
          if (status === 'COMPLETED') completedAppointments.push({ apptId, appointmentNo, start, patient, doctor, clinical, offset });
        }
      }
    }

    const doctorUser = await trx('users').where({ username: 'doctor' }).first('id');
    for (const appt of completedAppointments) {
      const at = toSqlDateTime(addMinutes(appt.start, 15));
      const [recordId] = await trx('medical_records').insert({
        patient_id: appt.patient.id,
        doctor_id: appt.doctor.id,
        appointment_id: appt.apptId,
        visit_date: toSqlDate(appt.start),
        chief_complaint: appt.clinical.complaint,
        diagnosis: appt.clinical.diagnosis,
        treatment: appt.clinical.meds.length ? 'Medication as prescribed. Advice given on rest and fluids.' : 'Advice given. Review with investigation results.',
        clinical_notes: 'Demo clinical note - fictional data for academic demonstration.',
        follow_up_date: rand() > 0.6 ? toSqlDate(addDays(appt.start, 14)) : null,
        created_by: appt.doctor.username && doctorUser ? doctorUser.id : systemUserId,
        updated_by: appt.doctor.username && doctorUser ? doctorUser.id : systemUserId,
        created_at: at,
      });
      appt.recordId = recordId;
      appt.labItems = [];
      appt.rxItems = [];

      // Prescription
      if (appt.clinical.meds.length && rand() < 0.75) {
        const prescriptionNo = await nextNumber(trx, 'RX');
        const recent = appt.offset >= -2;
        const [rxId] = await trx('prescriptions').insert({
          prescription_no: prescriptionNo,
          patient_id: appt.patient.id,
          doctor_id: appt.doctor.id,
          medical_record_id: recordId,
          status: 'PENDING',
          created_by: systemUserId,
          created_at: at,
        });
        let allDispensed = !recent;
        for (const code of appt.clinical.meds) {
          const qty = code === 'MED006' || code === 'MED013' || code === 'MED014' ? 1 : randInt(10, 30);
          const [itemId] = await trx('prescription_items').insert({
            prescription_id: rxId,
            medicine_id: medicines[code].id,
            dosage: code === 'MED006' ? '2 puffs' : '1',
            frequency: pick(['Twice daily', 'Three times daily', 'Once daily', 'When required']),
            duration_days: randInt(3, 14),
            quantity: qty,
            quantity_dispensed: 0,
            unit_price: medicines[code].price,
            instructions: 'After meals',
          });
          if (!recent) {
            const ok = await seedDispense(code, qty, rxId, prescriptionNo, toSqlDateTime(addMinutes(appt.start, 45)));
            if (ok) {
              await trx('prescription_items').where({ id: itemId }).update({ quantity_dispensed: qty });
              appt.rxItems.push({ id: itemId, code, qty });
            } else {
              allDispensed = false;
            }
          }
        }
        const dispensedCount = appt.rxItems.length;
        await trx('prescriptions').where({ id: rxId }).update({
          status: dispensedCount === 0 ? 'PENDING' : allDispensed ? 'DISPENSED' : 'PARTIALLY_DISPENSED',
          dispensed_at: dispensedCount ? toSqlDateTime(addMinutes(appt.start, 45)) : null,
          last_dispensed_by: dispensedCount ? systemUserId : null,
        });
      }

      // Laboratory request
      if (appt.clinical.labs.length && rand() < 0.7) {
        const requestNo = await nextNumber(trx, 'LAB');
        const recent = appt.offset >= -1;
        const status = recent ? pick(['REQUESTED', 'SAMPLE_COLLECTED']) : 'COMPLETED';
        const collectedAt = status !== 'REQUESTED' ? toSqlDateTime(addMinutes(appt.start, 40)) : null;
        const completedAt = status === 'COMPLETED' ? toSqlDateTime(addMinutes(appt.start, randInt(180, 1500))) : null;
        const [labId] = await trx('lab_requests').insert({
          request_no: requestNo,
          patient_id: appt.patient.id,
          doctor_id: appt.doctor.id,
          medical_record_id: recordId,
          priority: rand() < 0.2 ? 'URGENT' : 'ROUTINE',
          status,
          clinical_notes: appt.clinical.diagnosis,
          sample_collected_at: collectedAt,
          sample_collected_by: collectedAt ? systemUserId : null,
          completed_at: completedAt,
          requested_by: systemUserId,
          created_at: at,
        });
        for (const code of appt.clinical.labs) {
          const test = labTests[code];
          const abnormal = rand() < 0.2;
          const [itemId] = await trx('lab_request_items').insert({
            lab_request_id: labId,
            lab_test_id: test.id,
            price: test.price,
            status: status === 'COMPLETED' ? 'COMPLETED' : 'PENDING',
            result_value: status === 'COMPLETED' ? (test.unit ? String(randInt(50, 180) / 10) : abnormal ? 'Abnormal - see notes' : 'Within normal limits') : null,
            result_unit: status === 'COMPLETED' ? test.unit : null,
            reference_range: status === 'COMPLETED' ? test.range : null,
            result_notes: status === 'COMPLETED' && abnormal ? 'Flagged for doctor review (demo).' : null,
            is_abnormal: status === 'COMPLETED' && abnormal,
            result_entered_by: status === 'COMPLETED' ? systemUserId : null,
            result_entered_at: completedAt,
          });
          appt.labItems.push({ id: itemId, name: test.name, price: test.price, requestNo });
        }
      }
    }

    /* ---------------- Invoices & payments ---------------- */
    for (const appt of completedAppointments) {
      if (appt.offset > -2 || rand() < 0.35) continue; // leave some charges unbilled for the demo
      const items = [
        { type: 'CONSULTATION', desc: `Consultation - Dr. ${appt.doctor.first} ${appt.doctor.last} (${appt.appointmentNo})`, qty: 1, price: appt.doctor.fee, sourceType: 'APPOINTMENT', sourceId: appt.apptId },
        ...appt.labItems.map((l) => ({ type: 'LABORATORY', desc: `Lab test - ${l.name} (${l.requestNo})`, qty: 1, price: l.price, sourceType: 'LAB_ITEM', sourceId: l.id })),
        ...appt.rxItems.map((r) => ({ type: 'PHARMACY', desc: `Medicine - ${medicines[r.code].name}`, qty: r.qty, price: medicines[r.code].price, sourceType: 'PRESCRIPTION_ITEM', sourceId: r.id })),
      ];
      const subtotal = items.reduce((s, i) => s + toCents(i.price) * i.qty, 0);
      const issuedAt = toSqlDateTime(addMinutes(appt.start, 60));
      const invoiceNo = await nextNumber(trx, 'INV');
      const roll = rand();
      const paid = roll < 0.65 ? subtotal : roll < 0.82 ? Math.round(subtotal / 2) : 0;
      const [invoiceId] = await trx('invoices').insert({
        invoice_no: invoiceNo,
        patient_id: appt.patient.id,
        status: paid === 0 ? 'UNPAID' : paid >= subtotal ? 'PAID' : 'PARTIALLY_PAID',
        subtotal: fromCents(subtotal),
        discount: '0.00',
        total: fromCents(subtotal),
        amount_paid: fromCents(paid),
        issued_at: issuedAt,
        created_by: systemUserId,
      });
      await trx('invoice_items').insert(
        items.map((i) => ({
          invoice_id: invoiceId,
          item_type: i.type,
          description: i.desc,
          quantity: i.qty,
          unit_price: i.price,
          line_total: fromCents(toCents(i.price) * i.qty),
          source_type: i.sourceType,
          source_id: i.sourceId,
        }))
      );
      if (paid > 0) {
        const method = pick(['CASH', 'CASH', 'CARD', 'BANK_TRANSFER']);
        await trx('payments').insert({
          receipt_no: await nextNumber(trx, 'RCP'),
          invoice_id: invoiceId,
          amount: fromCents(paid),
          method,
          transaction_ref: method === 'CASH' ? null : `TXN${randInt(100000, 999999)}`,
          paid_at: toSqlDateTime(addMinutes(appt.start, 75)),
          received_by: systemUserId,
        });
      }
    }

    /* ---------------- Admissions & nursing notes ---------------- */
    const admissionPlan = [
      { patient: patients[3], doctor: doctors[0], ward: wards[0], bed: 'A-04', admittedDays: 2, discharged: false, reason: 'Dengue fever - monitoring of platelet count' },
      { patient: patients[8], doctor: doctors[1], ward: wards[2], bed: 'P-02', admittedDays: 1, discharged: false, reason: 'Chest pain - observation' },
      { patient: patients[15], doctor: doctors[3], ward: wards[1], bed: 'B-11', admittedDays: 6, discharged: true, reason: 'Fractured forearm - surgical fixation' },
    ];
    for (const plan of admissionPlan) {
      const admittedAt = toSqlDateTime(addMinutes(addDays(now, -plan.admittedDays), -120));
      const [admId] = await trx('admissions').insert({
        admission_no: await nextNumber(trx, 'ADM'),
        patient_id: plan.patient.id,
        doctor_id: plan.doctor.id,
        ward_id: plan.ward.id,
        bed_number: plan.bed,
        admitted_at: admittedAt,
        reason: plan.reason,
        status: plan.discharged ? 'DISCHARGED' : 'ADMITTED',
        discharged_at: plan.discharged ? toSqlDateTime(addDays(now, -3)) : null,
        discharge_summary: plan.discharged ? 'Recovered well after procedure. Discharged with follow-up in 2 weeks (demo).' : null,
        discharged_by: plan.discharged ? systemUserId : null,
        created_by: systemUserId,
      });
      for (let n = 0; n < 2; n += 1) {
        await trx('nursing_notes').insert({
          patient_id: plan.patient.id,
          admission_id: admId,
          temperature: (36.5 + rand() * 2).toFixed(1),
          pulse: randInt(70, 105),
          bp_systolic: randInt(105, 140),
          bp_diastolic: randInt(65, 90),
          respiratory_rate: randInt(14, 22),
          spo2: randInt(94, 100),
          notes: n === 0 ? 'Patient comfortable. Vital signs recorded (demo).' : 'Observations stable. Medication given as charted (demo).',
          recorded_at: toSqlDateTime(addMinutes(parseSqlDateTime(admittedAt), 180 + n * 360)),
          recorded_by: systemUserId,
        });
      }
    }

    /* ---------------- Attendance & leave ---------------- */
    const allEmployees = await trx('employees').where('status', 'ACTIVE').pluck('id');
    for (let offset = -10; offset <= -1; offset += 1) {
      const date = addDays(now, offset);
      if (date.getDay() === 0) continue;
      for (const empId of allEmployees) {
        const r = rand();
        const status = r < 0.82 ? 'PRESENT' : r < 0.92 ? 'LATE' : r < 0.97 ? 'HALF_DAY' : 'ABSENT';
        await trx('attendance').insert({
          employee_id: empId,
          attendance_date: toSqlDate(date),
          status,
          check_in: status === 'ABSENT' ? null : status === 'LATE' ? '08:40:00' : '07:55:00',
          check_out: status === 'ABSENT' ? null : status === 'HALF_DAY' ? '12:30:00' : '17:05:00',
          recorded_by: systemUserId,
        });
      }
    }
    const leavePlan = [
      { emp: employees[1], type: 'ANNUAL', start: 0, end: 2, status: 'APPROVED' },
      { emp: employees[4], type: 'SICK', start: 3, end: 4, status: 'PENDING' },
      { emp: employees[6], type: 'CASUAL', start: -15, end: -15, status: 'REJECTED' },
    ];
    for (const l of leavePlan) {
      const start = toSqlDate(addDays(now, l.start));
      const end = toSqlDate(addDays(now, l.end));
      await trx('leave_requests').insert({
        employee_id: l.emp,
        leave_type: l.type,
        start_date: start,
        end_date: end,
        days: l.end - l.start + 1,
        reason: 'Demo leave request',
        status: l.status,
        reviewed_by: l.status === 'PENDING' ? null : systemUserId,
        reviewed_at: l.status === 'PENDING' ? null : toSqlDateTime(addDays(now, l.start - 2)),
        created_by: systemUserId,
      });
    }

    await trx('audit_logs').insert({ user_id: systemUserId, action: 'DEMO_DATA_SEEDED', entity_type: 'system', details: JSON.stringify({ patients: patients.length, appointments: patientCursor }) });
  });

  console.log('');
  console.log('==============================================================');
  console.log(' Fictional demo data created. Demo role accounts:');
  createdUsers.forEach((u) => console.log(`   ${u.username.padEnd(12)} (${u.role})`));
  if (config.seed.demoPassword) {
    console.log('   Password: the value of SEED_DEMO_PASSWORD in server/.env');
  } else {
    console.log(`   Password for all demo accounts: ${demoPassword}`);
    console.log('   (randomly generated and shown only once - note it down)');
  }
  console.log('==============================================================');
  console.log('');
};
