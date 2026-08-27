# Developer A Ownership

## Your responsibility

You are the integration and release owner.

You own:

```text
src/app/page.js
src/app/api/expenses/route.js
src/app/api/analytics/route.js
src/app/api/health/route.js
src/components/Dashboard.js
src/lib/contract.js
src/lib/db.js
database.sql
.env.example
package.json
render.yaml
main branch integration
Render deployment
```

Developer B owns:

```text
src/components/ReceiptFlow.js
src/app/api/analyze/route.js
src/lib/cloudflare.js
```

## Golden rule

Do not modify B's implementation to "improve" it unless B has handed it to you for integration and there is a concrete integration bug.

Do not change the receipt contract without both developers agreeing.

## A Definition of Done

Before integrating B, A must prove:

- [ ] Dependencies install.
- [ ] Neon schema exists.
- [ ] `/api/health` returns 200.
- [ ] A demo expense can be saved.
- [ ] The same demo expense is rejected as duplicate.
- [ ] Dashboard loads from Neon.
- [ ] Dashboard updates after saving.
- [ ] Currency filter works if multiple currencies exist.
- [ ] `npm run build` succeeds.
- [ ] Render deployment is live.

After B integration:

- [ ] Replace A placeholder with B `ReceiptFlow`.
- [ ] `onExpenseSaved()` refreshes dashboard.
- [ ] Cloudflare environment variables are set in Render.
- [ ] Real receipt → AI → review → save → dashboard works in production.
