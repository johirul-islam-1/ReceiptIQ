# Installation — Developer A

## 1. Requirements

Install Node.js 24 if possible. The repository supports Node 22 through Node 24 and includes `.node-version` set to `24.14.1` for Render consistency.

Check your machine:

```bash
node -v
npm -v
```

## 2. Extract the ZIP

Open a terminal inside the extracted `receiptiq-developer-a` folder.

## 3. Install dependencies

```bash
npm install
```

The project already pins the dependencies in `package.json`, so you do **not** need to run separate install commands for each package.

Equivalent explicit dependency command, if you ever recreate the project manually:

```bash
npm install next@16.3.3 react@19.2.8 react-dom@19.2.8 react-is@19.2.8 @neondatabase/serverless@1.1.0 recharts@3.10.1 lucide-react@1.34.0
```

## 4. Do not install these

Do not add these unless the locked plan changes:

- Prisma
- Drizzle
- Express
- Axios
- Redux
- Supabase
- MongoDB packages
- SQLite packages
- Tailwind

## 5. Next

Continue with `NEON_SETUP.md` before starting the app.
