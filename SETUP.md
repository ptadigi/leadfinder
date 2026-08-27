# Lead Hunter Setup

This guide sets up the current full-stack version of Lead Hunter: Express backend, React/Vite frontend, Supabase database/auth, and Playwright worker.

## Requirements

| Requirement | Version |
| --- | --- |
| Node.js | 18+ |
| npm | 9+ |
| Supabase project | Required |
| Playwright Chromium | Required |

## 1. Create Supabase Project

1. Create a project at `https://supabase.com`.
2. Open Project Settings -> API.
3. Copy:
   - Project URL -> `SUPABASE_URL`
   - anon/public key -> `SUPABASE_KEY` and `VITE_SUPABASE_ANON_KEY`
   - service_role key -> `SUPABASE_SERVICE_KEY`

Keep the service-role key server-side only.

## 2. Create Database Objects

Run the SQL files in Supabase SQL Editor:

```text
supabase/schema.sql
supabase/migrations/20260302140000_fix_apikeys_nullable.sql
supabase/migrations/20260320100000_create_orders.sql
supabase/migrations/20260321100000_atomic_job_claim.sql
supabase/migrations/20260417190000_tenant_scoped_leads.sql
```

Expected tables:

- `profiles`
- `leads`
- `scrape_jobs`
- `api_keys`
- `orders`

## 3. Configure Backend

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-role-key
PORT=3456
HEADLESS=true
EXTRACT_EMAILS=true
```

Install browser dependencies:

```bash
npx playwright install chromium
```

Check configuration:

```bash
node scripts/setup.js
```

## 4. Configure Frontend

```bash
cd frontend
npm install
cp .env.example .env
```

Fill in `frontend/.env`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## 5. Development

Run backend API and worker auto-start:

```bash
npm run dev
```

Run frontend dev server:

```bash
cd frontend
npm run dev
```

The Vite dev server is useful while editing UI. For production-style testing, build the frontend into `public/`.

## 6. Production-Style Local Run

```bash
cd frontend
npm run build
cd ..
npm run build
node dist/server.js
```

Open:

```text
http://localhost:3456
```

## 7. Admin Configuration

After signing in as an admin user:

- Open `/admin`.
- Configure pricing plans.
- Configure SePay merchant ID, secret key, IPN secret, and environment.
- Review users, API keys, revenue, and system stats.

## 8. Docker

```bash
docker compose up -d --build
```

Docker builds the frontend, compiles backend TypeScript, installs Playwright Chromium, and serves `dist/server.js`.

## 9. PM2

```bash
npm run start
```

Important: `src/server.ts` auto-starts a worker process, while `ecosystem.config.js` also defines a separate worker. For production, choose one strategy to avoid duplicate browser pools.

## 10. Troubleshooting

### Invalid or expired login

Check `SUPABASE_KEY` and `VITE_SUPABASE_ANON_KEY`.

### Leads are not saved

Check `SUPABASE_SERVICE_KEY`, database migrations, and RLS policies.

### Playwright fails to start

```bash
npx playwright install chromium
```

On Linux/Docker, make sure the Playwright system dependencies are installed.

### Port 3456 is already used

Change `PORT` in `.env`.

### Google Maps blocks scraping

Enable proxy support:

```env
PROXY_MODE=api
PROXY_API_URL=http://user:pass@proxy-gateway:port
```

## Security Notes

- Never commit `.env`.
- Never expose `SUPABASE_SERVICE_KEY` to the browser.
- `config/settings.json` can contain SePay secrets and is ignored by git.
- `data/`, exports, logs, archives, screenshots, and local debug files are ignored.
