# AuraStay Hotel Booking System

A React, Express and MongoDB migration of the supplied Blazor application. The original dark/gold interface, logos, Bootstrap stylesheet, page copy, hotel catalogue, room prices, booking flow and calculations are retained.

## Start in VS Code

Requires Node.js 22 or later. Open this folder, then run:

```powershell
npm install
npm run dev
```

Open http://127.0.0.1:5173. The API runs at http://127.0.0.1:5000. Keep the terminal open while using the app; press Ctrl+C there to stop it.

If AuraStay is already running, `npm run dev` prints its existing URL and exits normally. It does not launch another database or server. If a different application occupies either port, startup stops with a clear message before opening the database. A startup lock also protects simultaneous launches from two terminals.

No separate MongoDB installation is needed for local development. The first launch downloads an official MongoDB executable through `mongodb-memory-server`; this can take several minutes on a slow connection. It starts a real single-node MongoDB replica set on loopback port 27028 using WiredTiger, with persistent files in `data/mongodb`. Both runtime files and private data are ignored by Git. Do not run two local AuraStay servers against that directory at once.

MongoDB Compass connection:

```text
mongodb://127.0.0.1:27028/aurastay?replicaSet=aurastay
```

To use MongoDB Atlas or your own replica set, copy `.env.example` to `.env` and set `MONGODB_URI`. Replica-set transactions protect booking inventory and payment updates.

## Accounts

The original staff demo is `admin@aurastay.com` / `admin123`. Guests register through the original Register page. A local import utility can retain existing Blazor guest accounts and reservations; those passwords are upgraded from legacy SHA-256 to bcrypt after a successful login. Private database records are never committed.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start React and API together |
| `npm run build` | Create the React production bundle in `dist/` |
| `npm start` | Serve API and the previously built React bundle on port 5000 |
| `npm test` | Run rule and isolated real-MongoDB API tests |
| `npm run seed` | Seed missing catalogue records without resetting existing data |

For an internet-facing production instance, set `NODE_ENV=production`, a long random `SESSION_SECRET`, and an external replica-set `MONGODB_URI`; put the server behind an HTTPS reverse proxy. Configure the first admin via `ADMIN_EMAIL` and `ADMIN_PASSWORD` before seeding a new database.

## Original screens

Overview `/`, Rooms `/rooms`, Bookings `/bookings`, Account `/account`, Admin `/admin`, Guest Login `/login`, Admin Login `/admin-login`, Register `/register`, Logout `/logout`.

The PDF additionally requires profile editing, hotel/room management, review moderation and booking-status editing. These controls use the existing styling. Management panels sit below the original admin ledger in expandable sections.

The original quick-search form validates its dates and opens Rooms; its values are not forwarded, matching the Blazor behavior. Enter city/date filters on Rooms. City matching is exact and case-insensitive; keyword matching retains the original case sensitivity. Each reservation books exactly one unit of one package. Cancelled records remain in history and are excluded from active and revenue totals. Cash and bank transfer retain the original **demo** behavior: submitting them immediately marks the booking Paid/Confirmed. No method charges a real card. Card number, CVV and billing address are validated transiently; only the last four digits appear in a generated reference.

## Existing Blazor data

With AuraStay running against a fresh destination (seeded catalogue and staff account only):

```powershell
node scripts/import-blazor.mjs "C:\path\to\hotelbooking.db"
```

The importer reads a temporary copy of the SQLite database and its WAL files, preserves relational IDs, and imports guest accounts, bookings and payments transactionally. It refuses to merge over destination guest or reservation data. The original Blazor source is untouched. To target another database, set `MONGODB_URI` first.

## Project layout

`client/src/pages` contains the React pages, `client/src/context` session state, and `client/src/styles` the original theme and layout. `server/models` contains Mongoose schemas; `server/routes` exposes the REST API. `tests` exercises domain rules and full guest/admin workflows against an isolated replica set. The test database does not use the app's persistent data.

See `docs/REQUIREMENTS.md`, `docs/API.md`, and `docs/AuraStay.postman_collection.json` for requirement coverage and Postman requests.

## GitHub

Recommended repository name: **aurastay-hotel-booking-system**. Create an empty repository without a generated README, license or `.gitignore`, then connect and push the existing history:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/aurastay-hotel-booking-system.git
git push -u origin main
```

The repository already contains more than 30 meaningful migration commits. No empty commits, generated dependencies, database files, or private guest details are included.
