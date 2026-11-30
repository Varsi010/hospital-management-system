# Implementation plan, decisions and status

> Academic project. Fictional data only. Not a certified clinical system.

## 1. Project state

The repository started empty (only `instruction.md`). The full stack was scaffolded from scratch following the
specification. **No code has been executed on the development PC**. By request of the project owner, packages are
installed, and the app is run and tested, on a separate laptop. See the README *Verification* section for the first-run checklist.

## 2. Key decisions (please confirm or change)

| Topic | Decision | Reason |
|---|---|---|
| Language | **JavaScript** (CommonJS on server, ESM/JSX on client) | The spec prefers TypeScript, but the code could not be compiled or type-checked where it was written. Plain JS avoids a failing first build. Migrating to TS later is straightforward. |
| ORM / DB library | **Knex.js + mysql2** | Mature query builder with built-in migrations, seeds and transactions. Queries are parameterised and the SQL stays readable for a university project. |
| Auth | Opaque random session token in an **httpOnly, SameSite=Lax cookie**. Only its SHA-256 hash is stored in `user_sessions`. | Real server-side logout and revocation, absolute + idle expiry, and no token readable by JavaScript. |
| Passwords | bcrypt (bcryptjs, cost 10) | Modern adaptive hash. Pure JS, so no native build tools are needed on Windows. |
| Initial admin | Created by the seed from `ADMIN_*` env vars. A random password is generated and printed once if none is given, and must be changed at first login. | Spec: no hard-coded public default password. |
| Currency | Configurable (`CURRENCY_CODE`), default **LKR**, shown as "LKR 1,500.00" | Spec allows LKR if confirmed. Change it in `server/.env`. |
| Money | `DECIMAL(12,2)` in MySQL. All arithmetic in integer cents. | No floating-point money. |
| Dates | Stored as local `DATETIME`, returned as strings (`dateStrings`) | Avoids time-zone shifts. The server and MySQL should use the same local time zone. |
| Permissions | 48 permission codes in `server/src/config/permissions.js`, seeded to `permissions` / `role_permissions`. Admins can edit non-admin roles in the UI. | Centralised and refinable. Enforced on every API endpoint. |
| Doctor record access | Doctors may view all medical records (clinical relevance) but **edit only records they authored**. Appointment lists are scoped to the doctor's own patients. | A simple, explainable rule. Stricter "care-team" rules are future work. |
| Admin separation of duties | By default the Administrator does **not** get clinical-write, dispensing or payment permissions. | Least privilege. Can be granted later if needed. |
| Password reset | Administrator sets a temporary password, and the user must change it at next sign-in. | Appropriate for the academic scope; email reset is out of scope. |
| File uploads | PDF/JPG/PNG only, max `MAX_UPLOAD_MB`. Stored outside any public folder with random names and downloaded only through an authorised endpoint. | Spec §6.2 / §9. |
| Outpatients | Checking in an appointment opens an OPD visit. Walk-ins can also be registered. | Covers "support outpatient visits" without a separate complex module. |
| Billing integration | The "unbilled charges" endpoint collects consultations, lab items, dispensed medicines and discharged-admission ward charges. Each charge can be billed once (unless its invoice is cancelled). | Links the modules to billing as required. |

## 3. Phase checklist

| Phase | Scope | Status |
|---|---|---|
| 1 Foundation | Express app, env config, MySQL connection, health check, migrations, seeds, error handling, response shape | Implemented, not yet run |
| 2 Auth & RBAC | Roles/permissions, users, login/logout, hashing, sessions with expiry, rate-limited login, role middleware, login page, protected layout, change password | Implemented, not yet run |
| 3 Core records | Departments, doctors (+schedules), patients (+documents, duplicate check), staff | Implemented, not yet run |
| 4 Appointments | Booking with slot availability, conflict prevention, reschedule/cancel/check-in/complete/no-show, history, list + week calendar | Implemented, not yet run |
| 5 Clinical & lab | Medical records (author-only edit), nursing notes, lab catalogue, requests, sample, results with correction tracking, printable reports | Implemented, not yet run |
| 6 Pharmacy & billing | Medicines, batches/expiry, stock in/adjust, FEFO dispensing in transactions, alerts. Invoices, payments (partial), cancellation, receipts | Implemented, not yet run |
| 7 Admissions, reports, dashboard | Wards, admit/transfer/discharge, OPD visits, 6 reports with date filters, permission-aware dashboard | Implemented, not yet run |
| 8 Quality & handover | Unit + integration tests, README, API docs, backup/restore scripts | Written. **Tests must be run on the test laptop.** |

"Implemented, not yet run" means the code is complete, but per instruction §7 nothing is claimed to work until it has
been run. Report any errors from the first run and they will be fixed.

## 4. Out of scope (spec §14)

Native mobile app, patient portal, SMS/email, telemedicine, insurance, AI decision support, biometrics,
cloud/high-availability deployment.

## 5. Suggested next steps

1. On the test laptop, follow the README, then run `npm test` in `server/`.
2. Walk through the README *Verification* checklist with each demo role.
3. Confirm or change the decisions in section 2 (especially TypeScript and LKR).
