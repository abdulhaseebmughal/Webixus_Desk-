# Webixus Desk

Personal workspace for Abdul Haseeb to manage daily LinkedIn followups, saved prompts, comment strategies, ideas, and custom boards.

## Features

- **Today**: Opens first every time with `Asia/Karachi` date and time-of-day greeting, grouped into Overdue, Due Today, and Coming Next for followups and board reminders.
- **Followups**: Quick Add Person form defaulting to a 2-day followup, quick 2/4/7 day buttons, status filters (`Waiting`, `Replied`, `Call Booked`, `Closed`), full message history on **Done**, snooze shortcuts, and duplicate LinkedIn/Sales Navigator URL detection.
- **Prompts, Comment Strategies, and Ideas**: Chat-style compose box, automatic date stamping, pinned favorites, full verbatim reading view, and large Copy button (`Copied`).
- **My Boards**: Custom boards for tasks, notes, and links with optional reminder dates that feed directly into Today.
- **Global Search, Light/Dark Theme, Undo & Backup**: Search across the entire app, toggle Light/Dark mode with Webixus logo adaptation, confirm before deleting with Undo support, and Download/Restore JSON backups in Settings.

## Persistence Note

Data is saved automatically in browser storage (`IndexedDB` with a `localStorage` mirror) so nothing is lost on refresh or closing the app. Use **Download Backup** and **Restore Backup** in **Settings** to move data between devices.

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
