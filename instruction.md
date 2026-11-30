Hospital Management System (HMS)

Project Specification and Development Instructions

> **Purpose:** This document is the project brief and implementation
> guide for building a university-level Hospital Management System as a
> responsive web application.
> 
> **Important:** This is an academic project, not a certified clinical
> system. Use fictional/demo patient data only. Do not deploy it for
> real patient care or store real patient information without a separate
> security, privacy, legal, clinical-safety, and infrastructure review.

────────

1. Instructions for the coding agent

Act as a senior full-stack software engineer. Build this project in a
clear, maintainable, modular way.

Before writing substantial code:

1. Inspect the existing repository and identify its current structure,
tools, and conventions.
2. If the repository is empty, initialize the project using the stack
below.
3. Present a concise implementation plan and proposed folder structure.
4. Implement in small, verifiable phases. Do not generate the entire
application in one enormous step.
5. After each phase, run the relevant checks, fix errors, and summarize
what changed.
6. Do not silently omit requirements. If a requirement is ambiguous,
record the assumption and ask the project owner when the decision
materially affects the design.
7. Do not claim a feature works unless it has been implemented and
tested.
8. Keep secrets in environment variables. Provide an .env.example
containing placeholders, never real credentials.
9. Include database migrations/schema, seed data, validation, error
handling, and useful setup documentation.
10. Prefer simple, understandable solutions suitable for a university
project over unnecessary enterprise complexity.

First deliverable: a short plan, architecture, database entity outline,
and phased implementation checklist. Then proceed with Phase 1.

────────

2. Project overview

Build a Hospital Management System that centralizes common hospital
administration and service workflows.

The system should support:

• Patient registration and patient information management
• Doctor and department management
• Appointment scheduling
• Electronic medical records
• Laboratory requests and results
• Pharmacy inventory and prescription processing
• Inpatient admissions and outpatient visits
• Billing, invoices, and payment records
• Staff management
• Reports and dashboards
• User accounts, roles, and access control

The goal is to reduce manual paperwork, organize hospital information,
improve appointment and billing workflows, support inventory tracking,
and provide useful operational reports.

3. Technology stack

Use this stack unless the existing repository or project owner gives a
good reason to change it:

Frontend

• React
• Vite
• JavaScript or TypeScript (prefer TypeScript for new code)
• Tailwind CSS for styling
• React Router for page navigation
• A consistent component library or reusable in-house components
• A charting library only where charts add real value

Backend

• Node.js
• Express.js
• REST API
• JavaScript or TypeScript (use the same language choice consistently
across the project)

Database

• MySQL
• Use a relational schema with foreign keys, indexes, constraints, and
migrations.
• Use an established Node.js database library/ORM. Choose one, explain
the choice, and use it consistently.

Development environment

• Windows 10/11
• Visual Studio Code
• Local development first
• Git for version control
• Postman or an equivalent API client for API testing

Local development services

Use configurable ports. A suggested default is:

• React/Vite frontend: http://localhost:5173
• Express API: http://localhost:5000
• MySQL: localhost:3306

Do not hard-code these values throughout the application. Put
configuration in environment variables.

Web server note: Node.js/Express can serve the API directly during
local development. Apache is not required for this setup. A reverse
proxy such as Nginx can be considered later for deployment, but it is
not a requirement for local development.

────────

4. Architecture

Use a layered client-server architecture:

1. Presentation layer: React pages, forms, tables, dashboards, and
reusable UI components.
2. Application/API layer: Express routes and controllers that
receive requests and return responses.
3. Business logic layer: services that enforce workflow rules and
coordinate operations.
4. Data layer: repositories/ORM and MySQL database.

Keep route handlers thin. Put business rules in service modules.
Validate incoming data on the server even when the frontend also
validates it.

Suggested high-level request flow:

React UI -> REST API -> Controller -> Service -> Data access layer -> MySQL

The frontend must never connect directly to MySQL.

────────

5. User roles and permissions

The supplied specification lists these seven roles. Implement all seven
as the initial role set:

1. Administrator
2. Doctor
3. Nurse
4. Receptionist
5. Laboratory Staff
6. Pharmacist
7. Accountant

Use role-based access control (RBAC). Enforce permissions on the backend
API, not just by hiding frontend buttons.

Suggested initial permission boundaries:

────────

Role                                Main permitted work

────────

Administrator                       Manage users, roles, departments,
staff, configuration, and access to
administrative reports

Doctor                              View assigned/relevant patient
records; create diagnoses,
prescriptions, treatment notes, and
medical reports

Nurse                               View relevant patient details;
record nursing observations and
assigned care activities

Receptionist                        Register and update basic patient
details; manage appointments and
check-in

Laboratory Staff                    View laboratory requests; record
sample collection, test results,
and reports

Pharmacist                          View prescriptions; process
dispensing; manage medicine stock
and expiry information

Accountant                          Create/review bills; record payments; view financial and revenue reports

These are proposed starting permissions, not a complete legal or
clinical authorization model. Implement permissions in a centralized,
maintainable way so they can be refined.

Requirements: - Login and logout - Password change/reset workflow
appropriate for the academic scope - Secure password hashing (never
store plaintext passwords) - Role-based authorization middleware -
Session/token expiry and logout handling - Audit records for important
actions - Prevent users from accessing records or actions outside their
permissions - Create an initial administrator through a documented
seed/setup process; do not hard-code a public default password.

────────

6. Functional modules

6.1 Authentication and user management

• Login and logout
• User account creation and management by authorized administrators
• Assign one of the defined roles
• Activate/deactivate accounts
• Change password
• Enforce backend authorization
• Record important account and access-control events

6.2 Patient management

• Register a patient
• Generate a unique patient number
• Update patient demographic/contact details
• Search and view patient profiles
• View relevant appointment and medical history
• Upload supporting documents if file upload is included
• Validate required fields and avoid duplicate patient records where
practical

For the academic demo, use fictional patient details. Restrict document
upload types and sizes, and do not expose uploaded files publicly.

6.3 Doctor and department management

• Add and update doctor profiles
• Assign doctors to departments
• Store specialization and contact information as appropriate
• Manage doctor availability/schedules
• View doctors by department

6.4 Appointment management

• Book an appointment for a patient with a doctor
• View appointments in a list and calendar-style view
• Reschedule and cancel appointments
• Track appointment status, such as scheduled, checked-in, completed,
and cancelled
• Prevent obvious scheduling conflicts for the same doctor
• Keep a record of appointment changes

6.5 Electronic medical records (EMR)

• Record patient diagnosis
• Record prescriptions
• Record treatment history and clinical notes
• Attach or generate medical reports
• Link records to the patient and responsible doctor
• Store author and creation/update timestamps
• Do not allow unauthorized roles to alter clinical records

For a university demonstration, use simple structured fields and
fictional data. Do not implement automated diagnosis or treatment
recommendations.

6.6 Laboratory management

• Create laboratory test requests
• Link each request to a patient and requesting clinician
• Track request and sample status
• Record sample collection
• Enter results and reference notes
• Generate/view a laboratory report
• Track who entered or changed a result

6.7 Pharmacy and inventory management

• Maintain medicine records
• Track stock quantity and units
• Record stock additions and reductions
• Process prescriptions and dispensing
• Track batch and expiry information where practical
• Show low-stock and near-expiry alerts
• Prevent dispensing quantities greater than available stock

Do not treat the inventory list as a substitute for clinical prescribing
rules.

6.8 Billing and payments

• Create bills for consultation, laboratory, pharmacy, and admission
charges
• Generate an itemized invoice
• Record one or more payments against a bill if the design supports
partial payments
• Calculate outstanding balance
• Track payment method and transaction reference where appropriate
• Print or download a receipt/invoice
• Restrict financial actions to authorized roles

Use decimal-safe monetary types in the database; do not use
floating-point values for stored money calculations. Make currency
configurable. If the project owner chooses Sri Lankan Rupees, display
LKR consistently.

6.9 Inpatient and outpatient management

• Support outpatient visits
• Register an admission
• Record admission date, ward/room or bed information if implemented,
and discharge details
• Link admission charges to billing
• Track admission status

Keep this module appropriately scoped for a university project; do not
attempt a full hospital bed-management platform unless requested.

6.10 Staff management

• Register and update employee details
• Assign department
• Record attendance
• Record leave information
• Apply suitable role permissions to staff information

6.11 Reports and analytics

Provide useful filtered reports, including: - Patient reports -
Appointment reports - Revenue reports - Pharmacy/inventory reports -
Laboratory reports - Staff reports

Dashboard summary cards should include: - Total patients - Today’s
appointments - Revenue summary - Pending laboratory requests - Pharmacy
stock alerts

Use real database aggregates, not hard-coded demonstration numbers.
Include date filters where useful and handle empty states.

────────

7. User interface requirements

Create a clean, modern, professional hospital-administration interface.

General requirements: - Responsive layout for desktop, tablet, and
mobile widths - Clear navigation and page titles - Consistent spacing,
typography, colors, and form styles - Accessible labels and
keyboard-friendly controls - Loading, empty, success, and error states -
Confirmation before destructive actions - Search, sorting, pagination,
and filters for long tables - Form validation with helpful messages - Do
not use fake buttons or nonfunctional navigation

Required initial screens: 1. Login page 2. Main dashboard 3. Patient
list and patient registration/edit/profile screens 4. Doctor and
department screens 5. Appointment list, booking form, and calendar-style
screen 6. Medical record screen 7. Laboratory request and result screens
8. Pharmacy inventory and prescription processing screens 9. Billing,
invoice, and payment screens 10. Admission/outpatient screens 11. Staff
management screens 12. Reports screens 13. User and role management
screens

The dashboard and navigation should adapt to the signed-in user’s
permissions. A user should not see modules they are not authorized to
access.

────────

8. Database design expectations

Create a normalized relational database. The original specification
identifies these database modules:

• Users
• Roles
• Patients
• Doctors
• Departments
• Appointments
• Admissions
• Medical Records
• Laboratory Tests
• Pharmacy
• Billing
• Payments
• Employees

The implementation will likely need supporting tables, for example: -
role permissions or user-role mappings - doctor schedules -
prescriptions and prescription items - laboratory test catalog and test
request items - medicine batches and stock movements - invoice items -
attendance and leave records - audit logs - uploaded document metadata

These supporting tables are implementation recommendations to make the
listed modules work correctly.

Database rules: - Use primary keys and foreign keys. - Add indexes for
common searches and joins. - Use unique constraints for identifiers such
as patient number and username. - Use appropriate date/time and decimal
types. - Define deletion behavior carefully, especially for clinical,
billing, and audit history. - Prefer status fields and archival/soft
deletion where preserving history matters. - Add created_at and
updated_at timestamps where appropriate. - Use database transactions
for operations that update related records, such as invoice/payment or
stock movements. - Provide migrations and realistic fictional seed data.

Before implementation, show the proposed ERD or a readable table
relationship outline and explain the important relationships.

────────

9. Security, privacy, and reliability

Implement reasonable safeguards for an academic demonstration:

• Hash passwords using a modern password-hashing algorithm.
• Validate and sanitize all API inputs.
• Use parameterized database operations/ORM protections.
• Enforce RBAC on every protected backend endpoint.
• Use secure authentication configuration and token/session expiry.
• Apply sensible CORS settings.
• Rate-limit login attempts.
• Avoid leaking stack traces or secrets in production-style API
errors.
• Keep secrets in environment variables.
• Record audit events for important changes, especially clinical,
financial, user, and inventory actions.
• Use automatic session expiry.
• Restrict file uploads by type and size if enabled.
• Back up the database and document how to restore it.
• Do not log passwords, tokens, or unnecessary sensitive patient
details.

The source specification calls for daily database backups, weekly full
backups, a disaster recovery plan, and an audit trail. Document a
practical local-development backup and restore procedure. High
availability and disaster recovery beyond a local academic setup should
be described as future deployment work rather than falsely claimed as
implemented.

────────

10. API and code quality

• Use consistent REST endpoint naming and HTTP status codes.
• Keep controllers, services, validation schemas, and data access
separate.
• Use centralized error handling.
• Validate request bodies, query parameters, and route parameters.
• Return consistent JSON response shapes.
• Add API documentation, such as an OpenAPI/Swagger specification, if
practical.
• Add tests for authentication, authorization, and important business
workflows.
• Avoid duplicated business logic.
• Use clear naming and comments where they add value.
• Do not place secrets or production credentials in source control.

────────

11. Suggested project structure

Adapt this to the repository rather than forcing it onto an existing
project.

hospital-management-system/
├── client/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── patients/
│   │   │   ├── doctors/
│   │   │   ├── appointments/
│   │   │   ├── medical-records/
│   │   │   ├── laboratory/
│   │   │   ├── pharmacy/
│   │   │   ├── billing/
│   │   │   ├── admissions/
│   │   │   ├── staff/
│   │   │   ├── reports/
│   │   │   └── users/
│   │   ├── services/
│   │   └── styles/
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── patients/
│   │   │   ├── doctors/
│   │   │   ├── departments/
│   │   │   ├── appointments/
│   │   │   ├── medical-records/
│   │   │   ├── laboratory/
│   │   │   ├── pharmacy/
│   │   │   ├── billing/
│   │   │   ├── admissions/
│   │   │   ├── staff/
│   │   │   └── reports/
│   │   ├── database/
│   │   ├── utils/
│   │   └── app
│   └── package.json
├── docs/
│   ├── architecture.md
│   ├── database-design.md
│   └── api.md
├── .gitignore
├── .env.example
└── README.md

────────

12. Phased implementation plan

Build and verify the system in this order:

Phase 1 — Foundation

• Initialize frontend and backend
• Configure environment variables
• Connect to MySQL
• Add health-check API
• Set up migrations and seed process
• Establish shared error handling and project conventions

Acceptance: Both applications start locally, the API responds, and
the backend can connect to the database.

Phase 2 — Authentication and authorization

• Create roles and users
• Implement login/logout
• Hash passwords
• Add authentication and role middleware
• Build login page and protected application layout

Acceptance: Users can sign in, and unauthorized API requests are
rejected.

Phase 3 — Core hospital records

• Departments
• Doctors
• Patients
• Staff

Acceptance: Authorized users can create, view, search, and update
the relevant records with validation.

Phase 4 — Appointments

• Doctor schedules
• Appointment booking
• Rescheduling/cancellation
• Appointment status and calendar/list views

Acceptance: Appointment workflows work and basic doctor schedule
conflicts are prevented.

Phase 5 — Clinical and laboratory workflows

• Medical records
• Diagnoses and prescriptions
• Laboratory requests, sample status, and results

Acceptance: Records are linked to the correct patient and authorized
staff only can perform the relevant actions.

Phase 6 — Pharmacy and billing

• Medicine inventory and stock movements
• Prescription processing
• Invoices and invoice items
• Payments and receipts

Acceptance: Stock and financial calculations remain consistent,
including when an operation fails partway through.

Phase 7 — Admissions, reports, and dashboard

• Inpatient/outpatient workflows
• Reports and filters
• Dashboard aggregates
• Pharmacy alerts

Acceptance: Dashboard and reports use database data and respect user
permissions.

Phase 8 — Quality and handover

• Test critical workflows
• Test role permissions
• Improve validation and error states
• Document backup/restore
• Complete README and API documentation
• Verify a fresh local setup from the instructions

Acceptance: Another developer can install, configure, seed, run, and
test the project by following the README.

────────

13. Testing checklist

At minimum, test:

• Successful and failed login
• Password hashing and password change
• Each role’s allowed and forbidden actions
• Patient registration, search, and update
• Appointment creation, rescheduling, and cancellation
• Prevention of doctor schedule conflicts
• Medical record access restrictions
• Laboratory request and result workflow
• Pharmacy stock increase, dispensing, and low-stock alerts
• Invoice totals, payments, and outstanding balance
• Admission and discharge workflow
• Report date filters
• Audit log creation
• Database backup and restore instructions

Use fictional seed records only.

────────

14. Out of scope for the first version

Do not build these unless the project owner explicitly requests them
after the core system is complete:

• Native mobile application
• Patient self-service portal
• SMS and email notification integrations
• Telemedicine
• Insurance integrations
• AI-based clinical decision support
• Biometric authentication
• Cloud deployment and high-availability infrastructure

These are future enhancements listed in the supplied specification.

────────

15. Project assumptions and decisions

Use these initial decisions to avoid unnecessary setup delays:

• Project type: university/academic project
• Application: responsive web application
• Development environment: Windows 10/11
• Development approach: local development first
• Frontend: React + Vite + Tailwind CSS
• Backend: Node.js + Express
• Database: MySQL
• Initial roles: all seven roles listed in the source specification
• Initial currency: configurable; use LKR only if confirmed by the
project owner
• Data: fictional/demo data only
• Deployment: not part of the first milestone

If any of these assumptions are changed by the project owner, update
this document and the implementation accordingly.

────────

16. Final instruction

Start by inspecting the repository. Then provide:

1. A concise summary of the existing project state.
2. The proposed architecture and folder structure.
3. The proposed database tables and relationships.
4. Any important assumptions or decisions that need confirmation.
5. The implementation plan for Phase 1.

Do not start by generating every module at once. Build the system
incrementally, test each phase, and keep this document and the README
updated as implementation decisions evolve.