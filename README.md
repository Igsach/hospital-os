# HospitalOS — Enterprise HMS, EMR/EHR, CRM & Healthcare ERP

**HospitalOS** is a multi-tenant, production-oriented Hospital Management System, Electronic Medical Records (EMR/EHR), Healthcare CRM, and Hospital ERP designed for Indian hospitals, multi-speciality centres, nursing homes, and clinics.

## Architecture & Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, TanStack Table, Recharts, Zod.
- **Backend**: Modular REST APIs (`src/app/api/v1/*`) in TypeScript with server-side Zod validation, atomic PostgreSQL transactions, and immutable audit logging.
- **Database**: PostgreSQL (`db/migrations/001_initial_schema.sql` & `prisma/schema.prisma`).
  - **Local Runtime Trade-off**: Because local `psql`/Docker is optional, `src/server/db/client.ts` runs **real PostgreSQL via `@electric-sql/pglite`** persisted to `.data/hospitalos-pg` by default, and switches seamlessly to a standard `pg` connection pool when `USE_EXTERNAL_PG=true` and `DATABASE_URL` are provided.

## Security & RBAC

- Salted `crypto.scryptSync` password hashing and HMAC-SHA256 signed HTTP-only session cookies (`hospitalos_session`).
- Server-side RBAC enforcement (`requireAuth(module, action)`) on every API route.
- Account lockout after 5 consecutive failed logins.
- Immutable `audit_logs` and double-entry `ledger_entries`.
- Synthetic demo data only (no real patient records).

### Synthetic Demo Credentials

- **Super Admin**: `admin@hospitalos.in` / `Admin@123`
- **Doctor (Cardiology)**: `dr.sharma@hospitalos.in` / `Doctor@123`
- **Nursing Officer**: `nurse.priya@hospitalos.in` / `Nurse@123`
- **Front Desk**: `desk@hospitalos.in` / `Desk@123`
- **Pharmacist**: `pharma@hospitalos.in` / `Pharma@123`
- **Lab Technician**: `lab@hospitalos.in` / `Lab@123`
- **Billing & TPA**: `billing@hospitalos.in` / `Billing@123`

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
