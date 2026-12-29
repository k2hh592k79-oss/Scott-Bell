# BUSINESS HQ 0.2.0

A mobile-first founder workspace upgraded from the supplied V0.1 HTML application.

## Included
- Overview, founder profile, opportunity register, portfolio, product pipeline, unit economics, transactions, brand/marketing, operations, projects/tasks, Founder Academy, knowledge/decision log, backup/restore.
- Offline-capable PWA shell and browser-local fallback.
- Optional Express + SQLite backend with password-gated sessions.
- Optional genuine OpenAI-compatible AI integration, server-side only.
- JSON export/import.

## Quick local browser use (offline/local mode)
Open `public/index.html` in a modern browser. Records are saved in that browser's local storage. This mode is device/browser-specific and is not cloud sync. Some PWA features require HTTPS or localhost.

## Run with persistent backend and AI
1. Install Node.js 20+.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `HQ_PASSWORD` to a long unique password. Set `OPENAI_API_KEY` on the server only if you want genuine AI. Never put it in public/app.js or index.html.
5. Run `npm start`.
6. Open `http://localhost:3000`. The API endpoints are protected by an HttpOnly, SameSite=Strict session cookie. SQLite is stored in `server/business-hq.sqlite` unless DB_PATH is set.
7. For remote hosting, use a trusted host with persistent disk, HTTPS, backups, firewall restrictions and environment secrets. Do not deploy with the example password. Configure a reverse proxy and test your hosting provider's persistent storage.

### Backend API
- `GET /api/health` — non-secret capability status.
- `POST /api/login` — `{ "password": "..." }`.
- `POST /api/logout` — end session.
- `GET /api/workspace`, `PUT /api/workspace` — protected workspace persistence.
- `POST /api/ai` — protected server-side provider request.

**Important integration boundary:** The front end defaults to local browser mode. In Settings, sign in with HQ_PASSWORD, then explicitly choose Save local workspace to server or Load server workspace. This is manual single-workspace sync: there is no automatic background sync, conflict resolution, multi-user tenancy or cross-device merge. The app does not silently claim cloud persistence. AI requires a configured password/session and provider key; configure and test that integration before production use.

## Deploy to Render (persistent single-founder workspace)

1. Create a private Git repository and upload this project folder. Keep `.env`, database files and secrets out of Git; `.gitignore` is included.
2. In Render, create a new Blueprint from that repository and let it read `render.yaml`.
3. Set `HQ_PASSWORD` to a long, unique password (20+ characters) and `OPENAI_API_KEY` to your own provider key in the Render service environment. Never paste either secret into the source files or this chat.
4. Deploy and wait for `/api/health` to pass. Render's paid Starter service and persistent disk are specified because SQLite data on an ephemeral filesystem can be lost on redeploy.
5. Open the Render HTTPS URL, go to Settings, sign in with `HQ_PASSWORD`, then explicitly use Save local workspace to server. Export a JSON backup before the first cloud load.
6. Test a fresh browser session: sign in, load the saved workspace, create a test record, save, reload, and verify it remains. Remove the test record afterwards.

This Blueprint uses the included SQLite backend and does not require Supabase for the current single-founder design. A PostgreSQL migration (for example to Supabase) is a separate step if multi-user access, stronger tenancy boundaries or team collaboration are needed. Hosting is not performed automatically by this repository: a Render account and deployment approval are required.

## iPhone installation
1. Deploy the app to an HTTPS host with persistent server storage if using backend features.
2. Open the HTTPS URL in Safari.
3. Tap Share → Add to Home Screen → Add.
4. Launch BUSINESS HQ from the Home Screen. PWA installation and offline shell require HTTPS.
5. Export JSON backups regularly and store them somewhere safe. Import replaces the current browser workspace after confirmation.

## Data and security notes
- Browser-only mode stores data in localStorage on that device/browser.
- Backend database stores one workspace in SQLite; it is single-founder/single-workspace, not multi-tenant.
- Set strong secrets and HTTPS before public deployment. Keep `.env` out of source control.
- Do not store payment-card data, credentials or sensitive personal data.
- AI context is sent to the configured AI provider when you submit a prompt.
- This is an operational workspace, not a substitute for accounting, legal, tax, regulatory or product-safety advice.

## Testing report (this package build)
- Source-level checks: original V0.1 modules and browser localStorage/export reviewed.
- Automated syntax checks: see `npm run check` (requires Node.js).
- UI/manual testing in real Safari/iOS, Android and deployed hosting has not been performed in this environment.
- Database persistence, authenticated sessions and AI provider calls require installation/configuration and live integration tests.
- No hosted URL is included; hosting credentials and a deployment target were not supplied.
