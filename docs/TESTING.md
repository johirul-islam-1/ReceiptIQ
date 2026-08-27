# Testing — Developer A

## Test 1 — Health

Start locally:

```bash
npm run dev
```

Open:

```text
http://localhost:3000/api/health
```

Expected HTTP 200 and:

```json
{"ok":true,"database":true}
```

## Test 2 — Easy UI test

Open:

```text
http://localhost:3000
```

Click:

```text
Save demo expense
```

Expected:

1. The button sends the real demo receipt to `/api/expenses`.
2. Neon receives the row.
3. Dashboard refreshes.
4. This-month total becomes `$12.69` if the DB was empty and the current month is August 2026.

Click the same button again.

Expected:

```text
Demo expense already exists. Your duplicate guard is working.
```

## Test 3 — Expense GET API

Open:

```text
http://localhost:3000/api/expenses
```

Expected a JSON list containing the saved expense.

## Test 4 — Analytics API

Open:

```text
http://localhost:3000/api/analytics?currency=USD
```

Expected keys:

```text
totalSpend
receiptCount
averageExpense
categories
dailySpend
recentExpenses
availableCurrencies
```

## Test 5 — Arithmetic audit

Use a REST client or browser console to send a receipt whose subtotal + tax does not equal total.

Example mismatch:

```json
{
  "merchant": "Audit Test",
  "date": "2026-08-27",
  "currency": "USD",
  "items": [],
  "subtotal": 10,
  "tax": 1,
  "tip": null,
  "discount": null,
  "total": 99,
  "category": "Other",
  "warnings": [],
  "needsReview": false
}
```

The save may succeed, but the server must return an audit warning and persist `needsReview: true`. The product intentionally supports human review rather than discarding an ambiguous receipt.

## Test 6 — Production build

Before pushing to main:

```bash
npm run build
```

Do not deploy a commit that fails this command.
