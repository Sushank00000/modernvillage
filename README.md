# ModernVillage

Village grievance app for Gram Panchayats in Karnataka. Citizens report problems
with an accurate location and photo; the report is checked by AI, routed to the
right panchayat, escalated if it stays open, and closed only with photo proof.
English, Kannada and Hindi.

## Run it

```bash
npm install
cp .env.example .env.local     # then edit .env.local (see below)
npm run dev                    # http://localhost:5173
```

## Turn on live AI

The AI runs on the server. Pick one provider and add its key to `.env.local`:

| Provider | Key variable | Get a key |
|---|---|---|
| Claude (Anthropic) | `ANTHROPIC_API_KEY` | https://console.anthropic.com |
| Gemini (Google) | `GEMINI_API_KEY` | https://aistudio.google.com/app/apikey |
| OpenAI | `OPENAI_API_KEY` | https://platform.openai.com/api-keys |

Example for Claude:
```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-key
```

Restart `npm run dev` after editing `.env.local`. The AI powers the chatbot, report
triage (it checks the uploaded photo) and "Fetch live schemes" (web search).
"Fetch live schemes" needs Claude or Gemini; OpenAI does not have web search set up here.
If the AI is unavailable, the app uses built-in rules and says so.

## Database: MySQL (or the JSON file)

The server stores data in MySQL when `MYSQL_HOST` is set. Otherwise it uses `data/db.json`.

**Setup**

1. Install MySQL 8 or MariaDB 10.5+ and create a user, for example:
   ```sql
   CREATE USER 'gramseva'@'localhost' IDENTIFIED BY 'a-strong-password';
   GRANT ALL PRIVILEGES ON gramseva.* TO 'gramseva'@'localhost';
   ```
   The database itself is created by the app on first start (or by `server/schema.sql`).
2. Install the MySQL driver: `npm install` (it is listed in `package.json`).
3. Edit `.env.local`:
   ```
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=gramseva
   MYSQL_PASSWORD=a-strong-password
   MYSQL_DATABASE=gramseva
   ```
4. Check the connection: `npm run db:check`. It prints the row counts, or the error if it fails.
5. Start the app: `npm run dev`. The tables are created automatically.
6. Optional: to move existing `data/db.json` records into MySQL, run `npm run db:migrate`.
   It skips records already present.

`server/schema.sql` shows the table layout. Each table keeps its fields in a JSON column,
with indexed created and updated dates.

## Panchayat offices: replace the sample list

The four offices in `src/lib/seedData.js` (Udupi, Manipal, Brahmavar, Kundapura) are
examples with approximate coordinates and placeholder emails. Before real use,
edit them in `data/db.json` (under `"panchayats"`) or in `seedData.js` before the
first run. Each office needs its real GPS point, coverage radius, and official email.

## Notes

- **Location accuracy.** GPS on a phone outdoors is usually within 5–20 m. Laptops
  use Wi-Fi location, which can be off by hundreds of metres. The location step shows
  the accuracy and lets you tap or drag the pin to correct it.
- **Email.** Alerts are saved to `data/outbox.json`. To deliver them, connect an
  email service in `server/api.js` (the `email` function).
- **Panchayat login.** The password is `VITE_PANCHAYAT_PASSWORD`. Variables starting
  with `VITE_` are visible in browser code, so this is a demo gate only. Real access
  control needs server-side login.
- **Deployment.** `npm run build` creates a static site, but the backend in `server/`
  runs only with `npm run dev` or `npm run preview`. For a public site, deploy the
  server too (for example on a Node host) and keep the key on the server.

## Structure

```
server/api.js            backend routes: AI, live schemes, uploads
server/store.js          storage: MySQL driver and JSON driver
server/ai.js             AI providers: Claude, Gemini, OpenAI
server/schema.sql        MySQL table layout
server/env.js            loads .env / .env.local on the server
scripts/                 db:check and db:migrate
src/api/base44Client.js  browser client for the server (live polling)
src/lib/localAI.js       offline fallback rules
src/components/LocationPicker.jsx   GPS + map pin
src/pages/               one file per route
```
