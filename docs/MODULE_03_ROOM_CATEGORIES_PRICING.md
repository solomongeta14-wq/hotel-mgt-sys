# Module 03: Room Categories and Pricing

## Purpose
Configure room categories, occupancy limits, nightly/weekly/monthly rate plans, seasonal/weekend/holiday adjustments, extras, promotions, tax/service rules, rate-change approval workflows, and live availability quoting.

## Key Features & Endpoints
- **Room Categories (`GET /api/categories`, `POST /api/categories`, `PATCH /api/categories/:id`)**: Supports Single, Double, Twin, Deluxe, Executive, and Suite definitions with nightly/weekly/monthly rates, extra-bed/extra-guest/child charges, tax/service charge %, deposit %, and cancellation policy.
- **Seasonal, Weekend, Holiday & Date-Specific Rules (`GET/POST/PATCH /api/categories/rate-rules`)**: Priority-ordered pricing adjustments (`PERCENT`, `FIXED`, `OVERRIDE`).
- **Promotions (`GET/POST /api/categories/promotions`)**: Date-bounded promo codes (`HORIZON15`, `CORP500`) with minimum night thresholds and category targeting.
- **Rate Change History & Approval Governance (`POST /api/categories/:id/rate-change`, `PATCH /api/categories/rate-changes/:id/review`)**: Accountants/managers can propose rate changes (`PENDING_APPROVAL`), while only `pricing:approve` (`GENERAL_MANAGER`) can approve/reject and apply changes.
- **Availability & Price Quote Engine (`GET /api/categories/availability-quote`)**: Computes real conflicting room inventory and itemized nightly/weekly/monthly + extras + promo + tax + service + deposit totals.

## Verification
- Backend unit tests (`tests/unit/pricing.test.ts`): 2 tests passing
- Backend integration tests (`tests/integration/categories.test.ts`): 3 tests passing
- Frontend tests (`src/test/categories.test.tsx`): 2 tests passing
