# Webixus Desk

Personal workspace to manage daily LinkedIn followups, saved prompts, comment strategies, ideas, and custom boards.

## Environment Variables (Vercel & Local)

Add this variable in **Vercel -> Project Settings -> Environment Variables**:

- `MONGODB_URI` (required for MongoDB sync across phone and laptop)
- `MONGODB_DB` (optional, defaults to database in URI or `webixus_desk`)
- `DESK_PASSWORD` (optional private passcode to lock the app when deployed online)

## How Persistence Works

- When `MONGODB_URI` is set in Vercel (or `.env.local`), `/api/desk` and `/api/health` connect to MongoDB automatically and cache locally in the browser for fast loading.
- When `MONGODB_URI` is not set, data saves automatically in browser storage (`IndexedDB` + `localStorage`).
- **Download Backup** and **Restore Backup** in **Settings** work in both modes.

## Run Locally

```bash
npm install
npm run dev
```

## Verify

```bash
npm run lint
npm test
npm run build
```
