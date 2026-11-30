# Architecture

## Layers

```
React (Vite, Tailwind) ──HTTP/JSON──▶ Express routes ─▶ controllers ─▶ services ─▶ Knex (data access) ─▶ MySQL
          ▲                               │
          └──── httpOnly session cookie ──┘  middleware: helmet, CORS, rate limit, authenticate, RBAC, zod validation
```

| Layer | Location | Responsibility |
|---|---|---|
| Presentation | `client/src/features/*`, `client/src/components/ui` | Pages, forms, tables, dashboard. Hides what the user cannot access. |
| API | `server/src/modules/*/*.routes.js`, `*.controller.js` | URL mapping, permission checks, validation, HTTP responses. Kept thin. |
| Business logic | `server/src/modules/*/*.service.js` | Workflow rules (conflicts, stock, billing), transactions, audit. |
| Validation | `server/src/modules/*/*.schemas.js`, `utils/validators.js` | zod schemas for body, query and params. |
| Data access | Knex query builder (`server/src/database/db.js`) | Parameterised SQL. Rows are converted to camelCase. |
| Database | MySQL 8, `server/src/database/migrations` | Schema, FKs, indexes, constraints. |

The frontend never connects to MySQL directly.

## Request lifecycle

1. `helmet`, `cors`, JSON body parsing, `cookie-parser`, request log (path only, no query strings).
2. Public routes: `GET /api/health`, `GET /api/config`, `POST /api/auth/login|logout`.
3. `authenticate` looks up the session by token hash, checks expiry and inactivity, loads the user, role and permissions,
   and refreshes the sliding inactivity window.
4. `enforcePasswordChange` blocks users who still have a temporary password.
5. Module router, then `requirePermission(...)`, then `validate(...)`, then the controller, then the service.
6. Errors are converted by `middleware/error-handler.js` to `{ success: false, error: { code, message, details? } }`
   without stack traces.

## Folder structure

```
hms/
├── client/                React app (Vite)
│   └── src/
│       ├── app/           App.jsx (routes), navigation.js (permission-aware sidebar)
│       ├── components/    ui/ (Button, Form, DataTable, Modal, Pickers…), RouteGuards
│       ├── context/       Auth, Config, Toast providers
│       ├── features/      one folder per module (patients, appointments, billing, …)
│       ├── hooks/         useFetch, useForm, useDebounce
│       ├── layouts/       AppLayout (sidebar, header, mobile drawer)
│       ├── services/      api.js (fetch wrapper)
│       ├── styles/        Tailwind entry + component classes
│       └── utils/         formatting, dates, decimal-safe money
├── server/                Express API
│   ├── src/
│   │   ├── config/        env.js (all settings), permissions.js (RBAC definition)
│   │   ├── database/      knexfile, db, create-database, migrations/, seeds/
│   │   ├── middleware/    auth, authorize, validate, rate-limit, upload, error-handler
│   │   ├── modules/       auth, users, roles, audit, departments, staff, doctors, patients,
│   │   │                  appointments, visits, medical-records, laboratory, pharmacy,
│   │   │                  prescriptions, billing, admissions, reports, dashboard, system
│   │   ├── utils/         api-error, pagination, validators, money, dates, sequence, audit …
│   │   ├── routes.js      route registry
│   │   ├── app.js         Express app factory
│   │   └── server.js      entry point
│   ├── tests/             unit/ and integration/ (Jest + Supertest)
│   └── uploads/           private patient documents (git-ignored)
├── scripts/               backup-db.ps1, restore-db.ps1
├── backups/               backup output (git-ignored)
└── docs/                  this documentation
```

## Cross-cutting concerns

- **Transactions**: invoice creation, payments, cancellations, dispensing, stock receipts and adjustments, appointment
  booking and status changes, and admissions all run in `db.transaction()` with `FOR UPDATE` row locks where
  concurrent updates matter (doctor row for bookings, invoice row for payments, batch rows for stock).
- **Number sequences**: `PAT-2026-000001`, `APT-…`, `INV-…`, `RCP-…`, `LAB-…`, `RX-…`, `ADM-…`, `OPD-…`, `EMP-00001`
  come from the `sequences` table inside the same transaction.
- **Audit trail**: `utils/audit.js` writes to `audit_logs` inside the same transaction as the change. Passwords and
  tokens are scrubbed, and clinical content is not copied into the log (only identifiers and changed field names).
- **Sessions**: absolute lifetime `SESSION_ABSOLUTE_HOURS`, inactivity `SESSION_IDLE_MINUTES`. The client also signs out
  after inactivity.
