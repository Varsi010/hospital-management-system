# Hospital Management System (HMS)

A responsive web application for hospital administration: patients, doctors and departments, appointments,
electronic medical records, laboratory, pharmacy and inventory, admissions and outpatients, billing, staff, reports,
and user and role management with backend-enforced role-based access control.

> **Academic project.** Use fictional data only. This is not a certified clinical system and must not be used for real
> patient care without a separate security, privacy, legal, clinical-safety and infrastructure review.

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, Recharts |
| Backend | Node.js (≥ 18.18, 20 LTS recommended), Express 4, REST, zod validation |
| Database | MySQL 8 with Knex.js migrations/seeds (mysql2 driver) |
| Tests | Jest + Supertest |

Further documentation is in [docs/](docs/):

- [implementation plan & decisions](docs/implementation-plan.md)
- [architecture](docs/architecture.md)
- [database design / ERD](docs/database-design.md)
- [API reference](docs/api.md)
- [backup & restore](docs/backup-restore.md)

---

## 1. Prerequisites (Windows 10/11)

1. **Node.js 20 LTS** from <https://nodejs.org>. Check with `node -v` (must be 18.18 or newer).
2. **MySQL Server 8.0** (MySQL Installer for Windows). Note the root password you choose.
3. Optional: VS Code, Git, MySQL Workbench, Postman.

> If PowerShell refuses to run `npm` ("running scripts is disabled"), run once:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or use `npm.cmd` instead of `npm`.

## 2. Create a MySQL user

Open *MySQL Command Line Client* or Workbench as `root` and run (choose your own password):

```sql
CREATE USER 'hms_user'@'localhost' IDENTIFIED BY 'ChooseAStrongPassword1';
GRANT ALL PRIVILEGES ON hms_db.*      TO 'hms_user'@'localhost';
GRANT ALL PRIVILEGES ON hms_db_test.* TO 'hms_user'@'localhost';  -- for automated tests
FLUSH PRIVILEGES;
```

## 3. Configure

```powershell
cd path\to\hms
copy server\.env.example server\.env
copy client\.env.example client\.env     # optional, defaults are fine
```

Edit `server\.env`:

- `DB_USER`, `DB_PASSWORD`, `DB_NAME`: must match step 2.
- `DB_PORT`: the port MySQL listens on. The default is `3306`, but some installs use another port (for example
  `3307`). Check the `port=` line in `C:\ProgramData\MySQL\MySQL Server 8.0\my.ini` if you are unsure.
- `ADMIN_USERNAME` / `ADMIN_PASSWORD`: the initial administrator. If you leave `ADMIN_PASSWORD` empty, a random
  temporary password is generated and **printed once** during seeding.
- `SEED_DEMO_DATA=true` loads fictional demo data. `SEED_DEMO_PASSWORD` sets the password for the demo role accounts
  (random and printed once if empty).
- `CURRENCY_CODE` (default `LKR`), `HOSPITAL_NAME`, session timeouts, upload limits.

Never commit `.env` files. They are listed in `.gitignore`.

## 4. Install, create the database and run

From the project root:

```powershell
npm run install:all     # installs root, server and client packages
npm run db:setup        # creates DB, runs migrations, seeds roles, admin and demo data
npm run dev             # starts API (http://localhost:5000) and web app (http://localhost:5173)
```

**Write down the passwords printed by `db:setup`.** Then open <http://localhost:5173> and sign in.

### Demo accounts (when `SEED_DEMO_DATA=true`)

| Username | Role | Notes |
|---|---|---|
| `admin` (or your `ADMIN_USERNAME`) | Administrator | must change the password at first login if it was generated |
| `doctor` | Doctor | linked to *Dr. Amara Wijesinghe* (General Medicine) |
| `nurse` | Nurse | |
| `reception` | Receptionist | |
| `lab` | Laboratory Staff | |
| `pharmacist` | Pharmacist | |
| `accountant` | Accountant | |

All demo accounts share `SEED_DEMO_PASSWORD` (or the generated password printed during seeding).

### Useful commands

| Where | Command | Purpose |
|---|---|---|
| root | `npm run dev` | API + web app with live reload |
| root | `npm run db:reset` | **Destroys** all data, then rebuilds and reseeds the database |
| root | `npm run build` | Production build of the React app into `client/dist` |
| root | `npm start` | Start the API only |
| server | `npm run test:unit` | Unit tests (no database needed) |
| server | `npm test` | Unit + integration tests (needs MySQL and `DB_NAME_TEST`) |

### Single-port demo (optional)

```powershell
npm run build
# in server\.env set SERVE_CLIENT=true
npm start               # open http://localhost:5000
```

## 5. Verification checklist (first run on the test laptop)

On the developer's machine, MySQL setup (`npm run db:setup`), the API start-up and the health check have been
confirmed working. The automated tests and the web screens still need checking, so please verify:

1. `npm run db:setup` completes and prints the admin and demo credentials.
2. `http://localhost:5000/api/health` returns `"database": "up"`.
3. `cd server && npm test` passes (unit + integration).
4. Sign in as each demo role and check that:
   - **Receptionist**: registers a patient, books an appointment from free slots, sees the clash error when double-booking, checks the patient in on the day.
   - **Doctor**: sees own appointments, writes a medical record, prescribes, requests a lab test, cannot open Billing.
   - **Nurse**: records nursing observations and cannot create medical records.
   - **Lab staff**: collects a sample, enters results, and prints the report.
   - **Pharmacist**: dispenses a prescription, sees the insufficient-stock error, receives stock, sees low-stock/expiry alerts.
   - **Accountant**: creates an invoice from unbilled charges, records a partial payment, prints the invoice and receipt.
   - **Admin**: creates a user, edits role permissions, views the audit log, reports and staff attendance.
5. Resize the browser to phone width and confirm the sidebar becomes a menu and tables scroll inside their cards.

Please report any error message (terminal output or the browser console) so it can be fixed.

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| `ER_ACCESS_DENIED_ERROR` | Wrong `DB_USER`/`DB_PASSWORD` in `server\.env`, or the user lacks privileges (step 2). |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL service not running (start it from *Services*), or MySQL uses a different port: set `DB_PORT` to match `my.ini`. |
| API exits with "Could not use MySQL" | Intended: the API will not run without MySQL. Fix the reason it prints, then start it again. |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` | Keep `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` in `server\.env` (needed for MySQL 8's default login method). |
| Forgot the MySQL root password | In an **Administrator** PowerShell, from the project folder: `powershell -ExecutionPolicy Bypass -File scripts\reset-mysql-access.ps1`. It creates the app's MySQL user from `server\.env` and sets a new root password. |
| `ER_BAD_DB_ERROR` | Run `npm run db:setup` (or `npm run db:create` in `server`). |
| Port 5000 or 5173 in use | Change `PORT` in `server\.env` and `VITE_API_PROXY_TARGET`/`VITE_PORT` in `client\.env`. Also update `CLIENT_ORIGIN`. |
| Signed out unexpectedly | Sessions expire after `SESSION_IDLE_MINUTES` of inactivity or `SESSION_ABSOLUTE_HOURS`. |
| "Too many login attempts" | Wait `LOGIN_RATE_LIMIT_WINDOW_MINUTES`, or restart the API in development. |
| Times look shifted | Keep MySQL and the PC in the same time zone (dates are stored as local time). |

## 7. Security notes

- Passwords are hashed with bcrypt. Plaintext passwords are never stored or logged.
- Sessions use a random token in an httpOnly, SameSite=Lax cookie. Only a SHA-256 hash is stored server-side. Sessions
  have absolute and inactivity expiry and are revoked on logout, password change, password reset or deactivation.
- RBAC is enforced on every API endpoint. The UI only hides what the API would refuse anyway.
- All input is validated with zod. SQL is parameterised (Knex). CORS is restricted to `CLIENT_ORIGIN`. Login attempts
  are rate-limited. Security headers come from Helmet. Error responses contain no stack traces.
- Uploads are limited to PDF/JPG/PNG and `MAX_UPLOAD_MB`, stored outside public folders and served only to authorised users.
- Important actions are recorded in the audit log (clinical content is not copied into the log).
- Backups: see [docs/backup-restore.md](docs/backup-restore.md).
# hospital-management-system
