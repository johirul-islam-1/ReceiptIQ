# ReceiptIQ — Developer A Baseline

Developer A's complete hackathon baseline for the AI Receipt Expense Manager.

This repository intentionally contains **only A-owned production code** plus a temporary A-side walking-skeleton panel. Developer B later adds the receipt upload + Cloudflare AI flow.

## Locked stack

- Next.js 16.3.3
- React 19.2.8
- Node.js 22–24 (Render pinned to Node 24.14.1)
- JavaScript only — no TypeScript
- Neon PostgreSQL using `@neondatabase/serverless`
- Recharts
- Lucide React
- Plain CSS
- Render Web Service

## Developer A owns

- `src/app/page.js`
- `src/app/api/expenses/route.js`
- `src/app/api/analytics/route.js`
- `src/app/api/health/route.js`
- `src/components/Dashboard.js`
- `src/lib/contract.js`
- `src/lib/db.js`
- `database.sql`
- `.env.example`
- `package.json`
- deployment / main branch / integration

## Developer B will add

- `src/components/ReceiptFlow.js`
- `src/app/api/analyze/route.js`
- `src/lib/cloudflare.js`

Do not create competing implementations of those B-owned files in A's branch.

## A-side flow

```text
Frozen receipt contract
        ↓
POST /api/expenses
        ↓
server validation
        ↓
deterministic arithmetic audit
        ↓
SHA-256 duplicate fingerprint
        ↓
Neon PostgreSQL
        ↓
GET /api/analytics
        ↓
Dashboard.js
```

## Start here

1. Read `docs/INSTALL.md`.
2. Read `docs/NEON_SETUP.md`.
3. Copy `.env.example` to `.env.local` and add `DATABASE_URL`.
4. Run `database.sql` in Neon SQL Editor.
5. Run `npm run dev`.
6. Open `http://localhost:3000`.
7. Click **Save demo expense**.
8. Confirm the dashboard updates.
9. Click it again and confirm duplicate detection.
10. Follow `docs/RENDER_DEPLOY.md`.
11. When B is ready, follow `docs/B_INTEGRATION.md`.

## API contract B depends on

### `POST /api/expenses`

Body:

```json
{
  "merchant": "Starbucks",
  "date": "2026-08-27",
  "currency": "USD",
  "items": [
    {
      "name": "Latte",
      "quantity": 1,
      "unitPrice": 4.5,
      "total": 4.5
    }
  ],
  "subtotal": 11.75,
  "tax": 0.94,
  "tip": null,
  "discount": null,
  "total": 12.69,
  "category": "Food & Dining",
  "warnings": [],
  "needsReview": false
}
```

Successful response:

```json
{
  "success": true,
  "expense": {
    "id": "..."
  },
  "audit": {
    "arithmeticVerified": true,
    "warnings": [],
    "needsReview": false
  }
}
```

Duplicate response uses HTTP `409` with:

```json
{
  "success": false,
  "error": "DUPLICATE_EXPENSE"
}
```

## Important MVP decisions

- No authentication.
- No ORM.
- No Supabase.
- No SQLite.
- No receipt image storage yet.
- One `expenses` table.
- Receipt line items are JSONB.
- Dashboard never mixes currencies; analytics are filtered by currency.
- AI output is not persisted blindly. A validates it again before saving.

## Documentation

- `docs/A_OWNERSHIP.md`
- `docs/ARCHITECTURE.md`
- `docs/INSTALL.md`
- `docs/NEON_SETUP.md`
- `docs/TESTING.md`
- `docs/RENDER_DEPLOY.md`
- `docs/B_INTEGRATION.md`
- `LICENSES.md`
