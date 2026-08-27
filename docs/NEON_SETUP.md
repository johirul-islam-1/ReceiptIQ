# Neon Setup — Developer A

## 1. Create a Neon project

In the Neon dashboard:

1. Create a new project.
2. Use the default PostgreSQL database.
3. Copy the connection string for your database.

It looks similar to:

```text
postgresql://USER:PASSWORD@HOST.neon.tech/DBNAME?sslmode=require
```

## 2. Create `.env.local`

At repository root, create a file named:

```text
.env.local
```

Add:

```env
DATABASE_URL=PASTE_YOUR_REAL_NEON_CONNECTION_STRING_HERE
```

Never commit `.env.local`.

## 3. Create the schema

1. Open Neon SQL Editor.
2. Open this repository's `database.sql`.
3. Copy the full SQL.
4. Paste it into Neon SQL Editor.
5. Run it once.
6. Confirm that table `expenses` exists.

The script is idempotent: `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS` allow it to be run again safely for this MVP schema.

## 4. Verify database from the app

After `npm run dev`, open:

```text
http://localhost:3000/api/health
```

Expected:

```json
{
  "ok": true,
  "database": true
}
```

If it returns 503, check `DATABASE_URL` first.
