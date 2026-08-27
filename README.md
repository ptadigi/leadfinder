# Lead Hunter

Full-stack SaaS để thu thập, làm sạch, chấm điểm và xuất dữ liệu khách hàng tiềm năng (leads) từ Google Maps.

Người dùng tạo job quét theo **từ khóa + địa điểm**, theo dõi tiến độ realtime, rồi lọc/xuất Excel hoặc đồng bộ sang Google Sheets / Webhook / CRM.

```
Keyword + Location  →  Coverage Engine  →  Playwright Scraper  →  Clean & Score  →  Export / Sync
```

---

## Mục lục

- [Tính năng](#tính-năng)
- [Kiến trúc](#kiến-trúc)
- [Tech stack](#tech-stack)
- [Yêu cầu hệ thống](#yêu-cầu-hệ-thống)
- [Cài đặt local](#cài-đặt-local)
- [Biến môi trường](#biến-môi-trường)
- [Thiết lập Database](#thiết-lập-database)
- [Chạy dev](#chạy-dev)
- [Deploy](#deploy)
  - [Cách 1: Docker Compose](#cách-1-docker-compose-khuyến-nghị)
  - [Cách 2: PM2 trên VPS](#cách-2-pm2-trên-vps)
  - [Cách 3: CI/CD GitHub Actions](#cách-3-cicd-github-actions)
  - [Nginx reverse proxy + SSL](#nginx-reverse-proxy--ssl)
- [Cấu hình sau deploy](#cấu-hình-sau-deploy)
- [Vận hành & monitoring](#vận-hành--monitoring)
- [API công khai](#api-công-khai)
- [Testing](#testing)
- [Bảo mật](#bảo-mật)
- [Troubleshooting](#troubleshooting)

---

## Tính năng

**Thu thập dữ liệu**
- Quét Google Maps theo từ khóa + địa điểm, giới hạn số lead, concurrency tự động theo RAM/CPU.
- **Coverage Engine**: tự mở rộng địa điểm (tỉnh → quận/huyện → phường/xã) và biến thể từ khóa để phủ rộng.
- **Adaptive wave**: nếu chưa đạt target, tự sinh thêm truy vấn đợt 2.
- **Smart stop**: chặn nhánh từ khóa/địa điểm cho yield thấp để tiết kiệm thời gian.
- Trích xuất email/số điện thoại từ website doanh nghiệp.
- Browser pool (nhiều Chromium × nhiều tab), stealth fingerprint, hỗ trợ proxy.

**Chất lượng dữ liệu**
- Chuẩn hóa số điện thoại Việt Nam (mobile/landline/hotline → E.164).
- Chuẩn hóa & validate email, loại địa chỉ rác/placeholder.
- **Lead scoring 0–100** với nhãn: Hot Lead / Good Lead / Need Review / Low Quality.
- Tự phát hiện & gộp trùng (theo số điện thoại, tên + địa chỉ).

**Quản lý & xuất**
- Dashboard realtime qua SSE, danh sách lead có filter/sort/phân trang, saved views.
- Export Excel với 5 preset: `full`, `call`, `zalo`, `crm`, `review`.
- Integration Hub: Google Sheets (OAuth), Webhook, CRM (Getfly, MISA AMIS) + auto-sync khi job xong + retry queue.

**Nền tảng**
- Supabase Auth (email/password + Google OAuth), RLS theo user.
- Phân tier: Free / Pro / Business / Admin, giới hạn job/ngày và job đồng thời.
- API key cho tích hợp ngoài qua `/api/v1`.
- Admin panel: users, API keys, pricing, cấu hình SePay, doanh thu, analytics.
- Thanh toán SePay (subscription + bán source code) với IPN xác thực.
- Audit log, worker heartbeat, queue diagnostics.

---

## Kiến trúc

```
┌────────────────────────────────────────────────────────────┐
│  React SPA (Vite build → public/)                          │
│  Ant Design · React Query · SSE live feed                   │
└───────────────────────┬────────────────────────────────────┘
                        │ /api  (Supabase JWT)
                        │ /api/v1 (API key hoặc JWT)
┌───────────────────────▼────────────────────────────────────┐
│  Express 5  (src/server.ts, port 3456)                     │
│  security headers · CORS allowlist · rate limit · SEO SSR   │
│  routes: leads jobs scrape account admin payment export     │
│          integrations audit analytics health v1             │
└───────────────────────┬────────────────────────────────────┘
                        │ service-role client
┌───────────────────────▼────────────────────────────────────┐
│  Supabase Postgres + Auth + RLS                            │
│  scrape_jobs · leads · search_tasks · coverage_events       │
│  profiles · api_keys · orders · integrations · audit_logs   │
└───────────────────────▲────────────────────────────────────┘
                        │ atomic claim · lease · heartbeat
┌───────────────────────┴────────────────────────────────────┐
│  Worker (src/worker/worker.ts) — process riêng             │
│  claim job → coverage plan → search_tasks (lease 15')      │
│  → Playwright scrape → detail + email → insert atomic      │
│  → data cleaning → integration auto-sync                    │
└────────────────────────────────────────────────────────────┘
```

**Điểm quan trọng:** Web server và Worker là **2 process riêng**. Queue dùng `claim_next_job` với `FOR UPDATE SKIP LOCKED` nên nhiều worker không tranh nhau cùng 1 job. Trạng thái job trong DB là **source of truth** cho pause/cancel.

---

## Tech stack

| Thành phần | Công nghệ |
|---|---|
| Backend | Node.js 18+, TypeScript, Express 5 |
| Worker / Scraper | Playwright Chromium, browser pool, stealth |
| Database & Auth | Supabase (PostgreSQL, Auth, RLS) |
| Frontend | React 19, Vite 8, Ant Design 6, React Query 5 |
| Export | ExcelJS |
| Payments | SePay Payment Gateway (`sepay-pg-node`) |
| Validation | Zod 4 |
| Logging | Winston |
| Tests | Vitest |
| Deploy | Docker, Docker Compose, PM2 |

---

## Yêu cầu hệ thống

| Mục | Yêu cầu |
|---|---|
| Node.js | 18 trở lên |
| npm | 9 trở lên |
| RAM | Tối thiểu 2 GB, khuyến nghị 4 GB+ (Playwright ngốn RAM) |
| Supabase project | Bắt buộc |
| Chromium | Cài qua `npx playwright install chromium` |
| OS | Linux (production), macOS/Windows (dev) |

Ước lượng RAM: 1 browser ≈ 500 MB, mỗi tab thêm ≈ 80–120 MB. Cấu hình qua `MAX_BROWSERS` và `MAX_TABS_PER_BROWSER`.

---

## Cài đặt local

```bash
# 1. Clone
git clone <repo-url> leadfinder
cd leadfinder

# 2. Backend deps
npm install

# 3. Frontend deps
cd frontend && npm install && cd ..

# 4. Chromium cho Playwright
npx playwright install chromium

# 5. File môi trường
cp .env.example .env
cp frontend/.env.example frontend/.env

# 6. Kiểm tra cấu hình
node scripts/setup.js
```

Sau đó điền `.env` và `frontend/.env` (xem mục dưới).

---

## Biến môi trường

### Backend (`.env`)

**Bắt buộc**

| Biến | Mô tả |
|---|---|
| `SUPABASE_URL` | URL project Supabase, vd `https://xxx.supabase.co` |
| `SUPABASE_KEY` | anon/public key |
| `SUPABASE_SERVICE_KEY` | service_role key — **chỉ dùng server-side, không bao giờ đưa ra browser** |

**Bắt buộc nếu bật thanh toán**

| Biến | Mô tả |
|---|---|
| `SEPAY_ACCESS_SECRET` | Secret riêng để ký token truy cập source code. Tối thiểu 16 ký tự, random. Sinh bằng: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `SEPAY_ACCESS_TOKEN_TTL_HOURS` | Hạn dùng link nhận source (mặc định `168` = 7 ngày) |

> Merchant ID / secret key / IPN secret của SePay cấu hình trong **Admin UI**, lưu ở `config/settings.json` (đã gitignore).
> Endpoint IPN **từ chối toàn bộ request** nếu chưa cấu hình IPN secret (fail-closed) — đây là hành vi bảo mật có chủ đích.

**Server**

| Biến | Mặc định | Mô tả |
|---|---|---|
| `PORT` | `3456` | Cổng HTTP |
| `BASE_URL` | `http://localhost:3456` | URL công khai, dùng cho callback thanh toán |
| `ALLOWED_ORIGINS` | *(rỗng)* | Origin production cho CORS, cách nhau bằng dấu phẩy. localhost luôn được phép |
| `VITE_LANDING_MODE` | *(rỗng)* | Đặt `saas` để bật landing SaaS + SEO/JSON-LD server-side |
| `AUTO_START_WORKER` | *(rỗng)* | `true` để web server tự fork worker. **Để trống nếu chạy worker riêng** (PM2/Docker) |

**Scraping**

| Biến | Mặc định | Mô tả |
|---|---|---|
| `HEADLESS` | `true` | `false` để xem browser (debug) |
| `MAX_RESULTS` | `200` | Số lead tối đa mặc định |
| `DELAY_MIN` / `DELAY_MAX` | `3000` / `8000` | Delay giả người thật (ms) |
| `EXTRACT_EMAILS` | `true` | Có vào website lấy email không |
| `REQUEST_TIMEOUT` | `30000` | Timeout request (ms) |
| `CONCURRENCY` | `3` | Số tab song song mỗi job |
| `MAX_CONCURRENT_JOBS` | `5` | Số job worker xử lý cùng lúc |
| `MAX_BROWSERS` | `3` | Số Chromium tối đa |
| `MAX_TABS_PER_BROWSER` | `8` | Số tab mỗi browser |
| `POLL_INTERVAL` | `3000` | Chu kỳ worker hỏi queue (ms) |

**Proxy**

| Biến | Mặc định | Mô tả |
|---|---|---|
| `PROXY_MODE` | `none` | `none` \| `file` \| `api` |
| `PROXY_API_URL` | *(rỗng)* | Endpoint rotating proxy khi mode `api` |

Mode `file`: tạo `proxies.txt` (đã gitignore), mỗi dòng `protocol://user:pass@host:port`.

**Google Sheets integration (tùy chọn)**

| Biến | Mô tả |
|---|---|
| `GOOGLE_CLIENT_ID` | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Mặc định `http://localhost:3456/api/integrations/google/callback` |
| `TOKEN_ENCRYPTION_KEY` | Key mã hóa OAuth token (AES-256-GCM). Fallback về `SUPABASE_SERVICE_KEY` |

**Khác**

| Biến | Mô tả |
|---|---|
| `LOG_LEVEL` | `debug` \| `info` \| `warn` \| `error` |
| `ZALO_GROUP_URL` | Link nhóm Zalo giao source code |
| `WORKER_CODE_VERSION` | Version guard của worker, vd `coverage-v1` |
| `DATABASE_URL` hoặc `SUPABASE_DB_URL` | Postgres DSN cho script migration |
| `SUPABASE_DB_PASSWORD` | Dùng để tự dựng DSN nếu không có `DATABASE_URL` |

### Frontend (`frontend/.env`)

| Biến | Mô tả |
|---|---|
| `VITE_SUPABASE_URL` | Giống `SUPABASE_URL` |
| `VITE_SUPABASE_ANON_KEY` | anon key — **không dùng service_role** |
| `VITE_LANDING_MODE` | `saas` để build landing SaaS |

---

## Thiết lập Database

### Cách A: Supabase CLI (khuyến nghị)

```bash
npm i -g supabase
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

### Cách B: Chạy SQL thủ công

Mở **Supabase Dashboard → SQL Editor**, chạy lần lượt theo thứ tự thời gian trong `supabase/migrations/`:

```
20260302120000_auth_schema.sql              -- leads, scrape_jobs, profiles, api_keys + RLS
20260302140000_fix_apikeys_nullable.sql
20260320100000_create_orders.sql            -- bảng orders (thanh toán)
20260321100000_atomic_job_claim.sql         -- RPC claim_next_job
20260417190000_tenant_scoped_leads.sql      -- unique (user_id, google_place_id)
20260430203000_add_lead_quality_columns.sql -- lead scoring
20260430221500_search_coverage_engine.sql   -- search_tasks, coverage_events
20260430233000_queue_worker_version_guard.sql
20260501001000_integration_hub_foundation.sql
20260501003000_google_oauth_accounts.sql
20260501012000_resumable_search_tasks.sql
20260501014500_atomic_lead_insert_counter.sql
20260501021000_fix_claim_next_job_rpc.sql
20260501033000_worker_heartbeats.sql
20260501043000_audit_logs.sql
20260501050000_integration_retry_queue.sql
20260501054000_data_cleaning_queue.sql
20260827002000_orders_idempotency.sql       -- idempotency IPN
20260827010000_atomic_lead_merge.sql        -- gộp trùng atomic + lịch sử merge
```

### Cách C: Script có sẵn

```bash
npx ts-node scripts/apply-coverage-migration.ts
npx ts-node scripts/apply-quality-migration.ts
# ... xem thêm trong scripts/apply-*-migration.ts
```

Yêu cầu `DATABASE_URL` hoặc `SUPABASE_DB_PASSWORD` trong `.env`.

**Bảng chính:** `profiles`, `leads`, `scrape_jobs`, `search_tasks`, `coverage_events`, `api_keys`, `orders`, `integrations`, `integration_runs`, `integration_accounts`, `audit_logs`, `worker_heartbeats`, `data_cleaning_tasks`.

> Cần thêm bảng `system_config` nếu dùng `scripts/setup-config.ts`. Xem phần Troubleshooting.

---

## Chạy dev

Mở 3 terminal:

```bash
# 1. Backend API (port 3456)
npm run dev

# 2. Worker (bắt buộc, nếu không job sẽ nằm mãi trong queue)
npm run worker

# 3. Frontend dev server (port 5173, proxy /api → 3456)
cd frontend && npm run dev
```

Truy cập http://localhost:5173

### Chạy kiểu production ở local

```bash
cd frontend && npm run build && cd ..   # build vào public/
npm run build                            # tsc → dist/
node dist/server.js
npm run worker                           # terminal khác
```

Truy cập http://localhost:3456

---

## Deploy

### Cách 1: Docker Compose (khuyến nghị)

Docker sẽ build frontend → compile backend → cài Chromium → chạy `dist/server.js`.

```bash
# Trên server
git clone <repo-url> leadfinder
cd leadfinder
cp .env.example .env
nano .env          # điền SUPABASE_*, SEPAY_ACCESS_SECRET, BASE_URL, ALLOWED_ORIGINS

docker compose up -d --build
docker compose logs -f
```

Kiểm tra: `curl http://localhost:3456/api/health`

**Lưu ý worker:** `docker-compose.yml` mặc định chạy 1 container. Muốn worker tự chạy trong container đó, set `AUTO_START_WORKER=true` trong `.env`. Nếu muốn tách riêng, thêm service:

```yaml
  worker:
    build: .
    container_name: leadhunter-worker
    restart: unless-stopped
    env_file: [.env]
    environment:
      - NODE_ENV=production
      - WORKER_CODE_VERSION=coverage-v1
    command: ["node", "dist/worker/worker.js"]
    volumes:
      - ./data:/app/data
    deploy:
      resources:
        limits:
          memory: 2G
```

Khi tách riêng, **để trống `AUTO_START_WORKER`** để tránh chạy 2 browser pool.

Cập nhật phiên bản mới:

```bash
git pull
docker compose up -d --build
```

### Cách 2: PM2 trên VPS

```bash
# Chuẩn bị hệ thống (Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo bash -
sudo apt-get install -y nodejs
sudo npm i -g pm2

# Playwright cần các lib hệ thống
sudo apt-get install -y \
  libnss3 libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
  libgbm1 libgtk-3-0 libasound2 libxcomposite1 libxdamage1 libxfixes3 \
  libxrandr2 libxshmfence1 libpango-1.0-0 libcairo2 libx11-xcb1 \
  fonts-liberation ca-certificates wget

# Deploy
cd /opt && git clone <repo-url> leadfinder && cd leadfinder
npm ci
cd frontend && npm ci && npm run build && cd ..
npm run build
npx playwright install chromium

cp .env.example .env && nano .env

pm2 start ecosystem.config.js   # chạy cả server + worker
pm2 save
pm2 startup                      # tự khởi động khi reboot
```

`ecosystem.config.js` định nghĩa 2 app:
- `leadhunter-server` — Express, port 3456, giới hạn RAM 900 MB
- `leadhunter-worker` — Worker, giới hạn RAM 1200 MB, `WORKER_CODE_VERSION=coverage-v1`

> **Quan trọng:** vì `ecosystem.config.js` đã chạy worker riêng, **không** set `AUTO_START_WORKER=true`, tránh 2 worker chạy song song gây trùng browser pool.

Lệnh vận hành:

```bash
pm2 status
pm2 logs leadhunter-server --lines 100
pm2 logs leadhunter-worker --lines 100
pm2 restart ecosystem.config.js --update-env
pm2 stop leadhunter-worker
```

Deploy bản mới:

```bash
cd /opt/leadfinder
git pull
npm ci
cd frontend && npm ci && npm run build && cd ..
npm run build
pm2 restart ecosystem.config.js --update-env
```

### Cách 3: CI/CD GitHub Actions

Repo có sẵn `.github/workflows/`. Workflow deploy dùng SSH, cần khai báo **GitHub Secrets**:

| Secret | Mô tả |
|---|---|
| `VPS_HOST` | IP hoặc hostname server |
| `VPS_USER` | User SSH |
| `VPS_SSH_KEY` | Private key SSH (dạng PEM) |
| `VPS_PORT` | Cổng SSH (tùy chọn, mặc định 22) |

Khuyến nghị bảo mật: dùng user riêng (không phải `root`), key riêng cho deploy, và giới hạn quyền của key đó.

### Nginx reverse proxy + SSL

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    client_max_body_size 2m;

    location / {
        proxy_pass http://127.0.0.1:3456;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Cần cho SSE (live feed) — không buffer, không timeout sớm
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }
}
```

Lấy SSL: `sudo certbot --nginx -d yourdomain.com`

Sau khi có domain, cập nhật `.env`:

```env
BASE_URL=https://yourdomain.com
ALLOWED_ORIGINS=https://yourdomain.com
```

---

## Cấu hình sau deploy

1. **Tạo tài khoản admin**
   - Đăng ký qua UI, rồi trong Supabase SQL Editor:
     ```sql
     update profiles set tier = 'admin' where email = 'you@example.com';
     ```

2. **Vào `/admin` cấu hình**
   - **Plans**: giá, số job/ngày, job đồng thời, lead tối đa cho từng tier.
   - **SePay**: merchant ID, secret key, IPN secret, môi trường (`sandbox`/`production`).
   - Xem users, API keys, doanh thu, analytics.

3. **Cấu hình IPN trên SePay dashboard**
   - URL: `https://yourdomain.com/api/payment/ipn`
   - Secret: khớp với IPN secret đã nhập ở `/admin`.
   - Nếu chưa cấu hình secret, endpoint sẽ trả `500` cho mọi request (fail-closed, đúng thiết kế).

4. **Google Sheets (nếu dùng)**
   - Tạo OAuth client tại Google Cloud Console.
   - Redirect URI: `https://yourdomain.com/api/integrations/google/callback`
   - Điền `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`.

---

## Vận hành & monitoring

**Health check**

```bash
curl https://yourdomain.com/api/health
```

Trả về `status`, `uptime`, `memory`, `database`. HTTP `503` khi mất kết nối DB.

**Kiểm tra runtime (queue + worker)**

```bash
npx ts-node scripts/check-runtime.ts
```

Exit code `0` chỉ khi backend OK **và** không có job stale. Dùng được cho cron/monitoring.

**Sửa job bị treo**

```bash
npx ts-node scripts/repair-job-states.ts           # dry-run, chỉ xem
npx ts-node scripts/repair-job-states.ts --apply   # thực thi
```

Xử lý: job `running` mất heartbeat, job `completed` sai số liệu, job thiếu dữ liệu, search_task hết lease.

**Debug**

```bash
npx ts-node scripts/debug-latest-job.ts
npx ts-node scripts/debug-job-coverage.ts <jobId>
npx ts-node scripts/debug-quality.ts
```

**Trang `/jobs`** hiển thị queue status: worker online, job queued/running/stale, task pending/failed, lease hết hạn.

---

## API công khai

Base: `/api/v1`. Xác thực bằng API key (tạo ở `/settings`) hoặc Supabase JWT.

```bash
curl -H "Authorization: Bearer sk_xxx" https://yourdomain.com/api/v1/stats
```

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/scrape` | Tạo job quét |
| GET | `/api/v1/jobs` | Danh sách job |
| GET | `/api/v1/jobs/:id` | Chi tiết job |
| GET | `/api/v1/jobs/:id/stream` | SSE tiến độ job |
| PUT | `/api/v1/jobs/:id/pause` \| `/resume` | Tạm dừng / tiếp tục |
| DELETE | `/api/v1/jobs/:id` | Hủy job |
| GET | `/api/v1/leads` | Danh sách lead (phân trang) |
| GET | `/api/v1/leads/:id` | Chi tiết lead |
| GET | `/api/v1/export` | Tải Excel |
| GET | `/api/v1/stats` | Thống kê |
| POST | `/api/v1/auth/keys` | Tạo API key |

Rate limit theo tier (`daily_jobs`, `concurrent_jobs`) cấu hình ở `/admin`. Xem thêm tại `/api-docs` trong app.

---

## Testing

```bash
npm test                # Vitest toàn bộ
npm run test:watch      # watch mode
npx tsc --noEmit        # typecheck backend
cd frontend && npm run build && npm run lint
```

Bao gồm test bảo mật thanh toán (IPN fail-closed, chống forge, idempotency), token truy cập, an toàn gộp trùng lead, chuẩn hóa phone/email, coverage engine, encoding tiếng Việt.

---

## Bảo mật

**Nguyên tắc bắt buộc**
- **Không commit** `.env`, `config/settings.json`, `proxies.txt`, private key.
- `SUPABASE_SERVICE_KEY` chỉ ở server. Frontend dùng anon key.
- `SEPAY_ACCESS_SECRET` phải random, riêng biệt, không tái dùng key khác.

**Đã triển khai**
- IPN xác thực **fail-closed** (thiếu secret → từ chối), so sánh constant-time, đối chiếu lại đơn hàng với SePay trước khi nâng tier, idempotency theo transaction ID.
- Token truy cập source code: HMAC-SHA256 đầy đủ, có hạn dùng, gắn với invoice.
- OAuth token & CRM credential mã hóa AES-256-GCM khi lưu; API trả về dạng đã mask.
- Chặn SSRF cho webhook/CRM URL (loại private IP, link-local, CGNAT).
- Google Sheets ghi bằng `RAW` và CSV được escape → chống formula injection.
- RLS theo `user_id`; mọi route kiểm tra quyền sở hữu.
- Security headers, CSP, CORS allowlist, rate limit theo nhóm route.
- Audit log cho hành động quan trọng.

**Checklist trước khi lên production**
- [ ] `SEPAY_ACCESS_SECRET` đã set (random ≥32 byte)
- [ ] IPN secret đã cấu hình ở `/admin` và khớp SePay dashboard
- [ ] `ALLOWED_ORIGINS` đúng domain
- [ ] `BASE_URL` dùng `https://`
- [ ] Chỉ 1 chiến lược worker (PM2 **hoặc** `AUTO_START_WORKER`)
- [ ] Đã chạy đủ migration
- [ ] `npm test` xanh, build sạch
- [ ] Đã bật backup Supabase

---

## Troubleshooting

**Job nằm mãi ở `queued`**
Worker chưa chạy. Kiểm tra `pm2 status` / `docker compose ps`. Hoặc worker version không khớp `required_worker_version` — xem `scripts/debug-job-queue-guard.ts`.

**`Playwright browser not found`**
```bash
npx playwright install chromium
```
Trên Linux cần cài thêm system libs (xem mục PM2).

**Worker bị OOM kill**
Giảm `MAX_BROWSERS`, `MAX_TABS_PER_BROWSER`, `CONCURRENCY`. Mỗi browser ~500 MB.

**`Invalid or expired login`**
Sai `VITE_SUPABASE_ANON_KEY` hoặc `SUPABASE_KEY`.

**Lead không được lưu**
Kiểm tra `SUPABASE_SERVICE_KEY`, migration đã chạy đủ, và RPC `insert_lead_and_increment_counters` tồn tại.

**IPN trả 500**
Đúng thiết kế khi chưa cấu hình IPN secret. Vào `/admin` → SePay điền secret.

**Thiếu bảng `system_config`**
Repo chưa có migration cho bảng này. Nếu dùng `scripts/setup-config.ts`, tạo tay:
```sql
create table if not exists system_config (
  key text primary key,
  value text not null,
  updated_at timestamptz default now()
);
alter table system_config enable row level security;
create policy system_config_service_all on system_config
  for all to service_role using (true) with check (true);
```

**Google Maps chặn scraping**
Bật proxy:
```env
PROXY_MODE=api
PROXY_API_URL=http://user:pass@gateway:port
```
Hoặc tăng `DELAY_MIN`/`DELAY_MAX`.

**SSE live feed không chạy sau Nginx**
Cần `proxy_buffering off;` và `proxy_read_timeout` dài (xem mẫu Nginx ở trên).

**Port 3456 đã bị dùng**
Đổi `PORT` trong `.env`.

---

## Cấu trúc thư mục

```
leadfinder/
├── src/
│   ├── server.ts              # Express entry, static, SEO SSR
│   ├── index.ts               # CLI (scrape/export/sync/stats)
│   ├── api/
│   │   ├── routes/            # dashboard API + admin + payment + v1
│   │   ├── middleware/        # auth, rate-limit, validation
│   │   └── sepay-client.ts    # lớp bọc SDK SePay
│   ├── worker/                # worker loop, job processor, browser pool
│   ├── scraper/               # maps, detail, email, selectors
│   ├── services/              # coverage, integrations, cleaning, merge
│   ├── storage/               # supabase-db, excel-exporter
│   ├── browser/              # stealth, proxy rotator
│   └── utils/                 # phone/email normalize, lead quality, crypto
├── frontend/src/              # React app (build → ../public)
├── supabase/migrations/       # SQL migrations
├── tests/                     # Vitest
├── scripts/                   # migration/backfill/debug/ops
├── Dockerfile
├── docker-compose.yml
└── ecosystem.config.js        # PM2
```

---

## License

ISC
