# Architecture

## Runtime architecture

```text
Browser
  │
  ├── ReceiptFlow.js             Developer B
  │      │
  │      ├── POST /api/analyze   Developer B
  │      │       │
  │      │       └── Cloudflare Workers AI
  │      │
  │      └── POST /api/expenses  Developer A
  │              │
  │              ├── contract validation
  │              ├── arithmetic audit
  │              ├── duplicate fingerprint
  │              └── Neon Postgres
  │
  └── Dashboard.js               Developer A
         │
         └── GET /api/analytics
                 │
                 └── Neon Postgres
```

## Why this shape

This is a modular monolith, not microservices.

The two developers collaborate through stable boundaries:

1. A frozen receipt JSON contract.
2. HTTP API endpoints.
3. `ReceiptFlow` callback: `onExpenseSaved()`.

Developer B does not need database knowledge.
Developer A does not need Cloudflare model implementation knowledge.

## Persistence choice

PostgreSQL is appropriate because the dashboard needs aggregation by date/category/currency. Receipt line items are kept in JSONB to avoid unnecessary tables and joins during a four-hour MVP.

## Trust boundary

The save route treats the client/AI data as untrusted:

```text
AI/review result
    ↓
server validation
    ↓
deterministic arithmetic audit
    ↓
duplicate check
    ↓
persistence
```

This avoids directly writing model output into the database.
