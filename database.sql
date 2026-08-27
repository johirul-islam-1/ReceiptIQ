-- ReceiptIQ — Developer A database schema
-- Run this once in the Neon SQL Editor.

CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    merchant TEXT NOT NULL,
    expense_date DATE NOT NULL,

    category TEXT NOT NULL,
    currency VARCHAR(3) NOT NULL,

    subtotal NUMERIC(12, 2),
    tax NUMERIC(12, 2),
    tip NUMERIC(12, 2),
    discount NUMERIC(12, 2),
    total NUMERIC(12, 2) NOT NULL,

    items JSONB NOT NULL DEFAULT '[]'::jsonb,

    fingerprint TEXT NOT NULL UNIQUE,

    needs_review BOOLEAN NOT NULL DEFAULT FALSE,
    warnings JSONB NOT NULL DEFAULT '[]'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT expenses_currency_format
        CHECK (currency ~ '^[A-Z]{3}$'),

    CONSTRAINT expenses_items_array
        CHECK (jsonb_typeof(items) = 'array'),

    CONSTRAINT expenses_warnings_array
        CHECK (jsonb_typeof(warnings) = 'array'),

    CONSTRAINT expenses_category_allowed
        CHECK (
            category IN (
                'Food & Dining',
                'Groceries',
                'Transport',
                'Shopping',
                'Utilities',
                'Health',
                'Entertainment',
                'Travel',
                'Office',
                'Other'
            )
        )
);

CREATE INDEX IF NOT EXISTS idx_expenses_date
ON expenses (expense_date DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_category
ON expenses (category);

CREATE INDEX IF NOT EXISTS idx_expenses_currency
ON expenses (currency);

CREATE INDEX IF NOT EXISTS idx_expenses_merchant
ON expenses (merchant);

CREATE INDEX IF NOT EXISTS idx_expenses_created_at
ON expenses (created_at DESC);
