# Module 01: Main Dashboard

## Purpose
Provide hotel management and authorized staff with a real-time operational overview of room inventory, daily front-desk movements, occupancy rates, multi-period revenue summaries, departmental revenue, recent bookings/payments, guest activities, and operational alerts.

## Setup & Prerequisites
1. Ensure PostgreSQL is running and `backend/.env` contains a valid `DATABASE_URL`.
2. Install dependencies from repository root:
   ```bash
   npm install
   ```
3. Generate Prisma client, apply migrations, and seed demo data:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Start backend API and frontend dev server concurrently:
   ```bash
   npm run dev
   ```

## Key Workflows
- **Role-Based Authentication (`POST /api/auth/login`, `GET /api/auth/me`)**:
  - `GENERAL_MANAGER`: Full access across rooms, daily operations, occupancy, revenue, payments, guest activities, and alert management.
  - `RECEPTIONIST`: Rooms, daily operations, payments ledger, guest activities, and alerts (no full financial/revenue analytics).
  - `ACCOUNTANT`: Revenue summaries, trends, departmental revenue, and payments ledger (no housekeeping/maintenance alerts or room operations).
  - `HOUSEKEEPING_SUPERVISOR`: Room status KPIs and operational alert management (no financial/revenue or booking data).
- **Occupancy Formula**:
  `Occupancy Rate (%) = (Occupied Room-Nights / Total Active Room-Nights) × 100`
  Calculated dynamically across the selected reporting window (`today`, `7d`, `30d`, `90d`, `365d`, or `custom` date range) alongside a live snapshot of currently occupied rooms.
- **Revenue Summaries & Date Filters**:
  Computes Daily, Weekly (7d), Monthly (MTD), Annual (YTD), and Filtered Range totals from settled `PAID` receipts in PostgreSQL, plus Revenue Trend and Revenue-by-Department charts.
- **KPI & Chart Drill-Downs**:
  Authorized users can click any room status KPI, daily operations card, revenue card, department bar, or alert target link to open the filtered detail view (`/dashboard/rooms`, `/dashboard/operations`, `/dashboard/revenue`, `/dashboard/payments`, `/dashboard/activities`, `/dashboard/alerts`).
- **Seeded vs. Live Data Labeling**:
  Records created by the seed script are marked `isSeeded: true` and surfaced via `dataSource` metadata (`Demo / Seeded Data (PostgreSQL)`, `Live + Seeded Data`, or `Live Production Data`).

## Known Limitations (Module 01 Scope)
- Drill-down pages in Module 01 provide read/filter views and alert acknowledgement/resolution; full CRUD for rooms, categories, reservations, check-in/out, billing, housekeeping, and maintenance will be expanded sequentially in Modules 02–20.

## Verification & Test Results
- `npm run lint` (`tsc --noEmit` on `backend` & `frontend`): Passed (0 errors)
- `npm run build` (`tsc` + `vite build`): Passed (`dist/` generated cleanly)
- `npm run test --workspace=backend`: 3 test files, 13 tests passed against live PostgreSQL 17.4 (`tests/unit/occupancy.test.ts`, `tests/unit/permissions.test.ts`, `tests/integration/api.test.ts`)
- `npm run test --workspace=frontend`: 1 test file, 3 tests passed (`src/test/dashboard.test.tsx`)

