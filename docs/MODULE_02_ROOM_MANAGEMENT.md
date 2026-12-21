# Module 02: Room Management

## Purpose
Maintain the hotel's room inventory, room details, reservation assignments, status history, and out-of-service governance.

## Key Workflows & Endpoints
- **Room Inventory & Multi-Criteria Filtering (`GET /api/rooms`)**: Search by room number/building/wing/category and filter by floor, category, minimum capacity, status (`AVAILABLE`, `OCCUPIED`, `RESERVED`, `DIRTY`, `CLEANING`, `MAINTENANCE`, `OUT_OF_SERVICE`), and deactivated flag.
- **Create, Edit & Deactivate Rooms (`POST /api/rooms`, `PATCH /api/rooms/:id`, `PATCH /api/rooms/:id/active`)**: Restricted to `room:manage` (`GENERAL_MANAGER`); prevents deactivating currently `OCCUPIED` rooms (`409 Conflict`).
- **Room Profile & Audit Timelines (`GET /api/rooms/:id`)**: Shows description, amenities, facilities, accessibility features, photos, active reservations, `RoomStatusHistory`, and `RoomAssignmentHistory`.
- **Operational Status & Out-of-Service Governance (`PATCH /api/rooms/:id/status`)**: Requires `room:out_of_service` and a mandatory reason to mark a room `OUT_OF_SERVICE` or `MAINTENANCE`, automatically creating/resolving `OperationalAlert` items and logging `GuestActivity` + `AuditLog`.
- **Conflict-Free Room Assignment (`POST /api/rooms/:id/assign`)**: Uses a `Serializable` PostgreSQL transaction to block overlapping `CONFIRMED`/`CHECKED_IN` reservations on the same room (`409 Conflict`) and blocks assigning deactivated/maintenance/out-of-service rooms.

## Verification & Test Results
- Backend integration suite (`tests/integration/rooms.test.ts`): CRUD, occupied deactivation block, status/out-of-service reason + RBAC, and overlapping reservation conflict rejection.
- Frontend test suite (`src/test/rooms.test.tsx`): Card/table view switching, Create Room modal, and role-based UI controls.
