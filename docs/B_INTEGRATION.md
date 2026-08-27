# Developer B Integration

Use this only after B sends a handoff saying these files are ready:

```text
src/components/ReceiptFlow.js
src/app/api/analyze/route.js
src/lib/cloudflare.js
```

## Required B component contract

B must export a component usable as:

```jsx
<ReceiptFlow onExpenseSaved={handleExpenseSaved} />
```

After `POST /api/expenses` succeeds, B calls:

```js
onExpenseSaved();
```

## Required receipt JSON contract

B's reviewed receipt sent to `/api/expenses` must contain:

```js
{
  merchant: string,
  date: "YYYY-MM-DD",
  currency: string,
  items: [
    {
      name: string,
      quantity: number | null,
      unitPrice: number | null,
      total: number
    }
  ],
  subtotal: number | null,
  tax: number | null,
  tip: number | null,
  discount: number | null,
  total: number,
  category: string,
  warnings: string[],
  needsReview: boolean
}
```

## A integration edit

In `src/app/page.js`:

1. Import B's component:

```js
import ReceiptFlow from "@/components/ReceiptFlow";
```

2. Delete the complete `IntegrationPlaceholder` function.
3. Remove imports used only by that placeholder (`Camera`, `CheckCircle2`, `Database`, `LoaderCircle`, `Sparkles`, `DEMO_RECEIPT`).
4. Replace:

```jsx
<IntegrationPlaceholder onExpenseSaved={handleExpenseSaved} />
```

with:

```jsx
<ReceiptFlow onExpenseSaved={handleExpenseSaved} />
```

Do not change Dashboard or the API contract just to accommodate B. If B's result shape is wrong, B normalizes it inside B-owned code.

## Environment variables after B integration

Add locally to `.env.local` and in Render:

```env
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
CLOUDFLARE_AI_MODEL=@cf/meta/llama-3.2-11b-vision-instruct
```

Never prefix secrets with `NEXT_PUBLIC_`.
