# Inventory & Order Management API

REST API untuk manajemen produk dan order: autentikasi JWT dengan OTP email, CRUD produk
(pagination, filter, sort, cache), dan pembuatan order dengan penguncian stok + idempotency key.

> **Status jujur proyek ini:** proyek **portofolio/belajar**, **bukan** aplikasi produksi.
> **Belum ada test otomatis** (`npm test` hanya `echo "No test yet"` lalu exit 0).
> Redis dan RabbitMQ dipakai **sebagai eksplorasi** (cache, OTP, idempotency, publish event),
> belum ada jaminan reliabilitas/operasional produksi. Belum pernah di-deploy/diverifikasi
> berjalan di server publik dari repo ini.

---

## Stack yang benar-benar dipakai

Diambil dari `package.json` (`"type": "module"` → **JavaScript ESM**, bukan CommonJS):

| Kebutuhan | Pustaka | Versi |
|---|---|---|
| HTTP framework | express | ^5.2.1 |
| Database driver | pg | ^8.20.0 |
| ORM / query builder | sequelize + pg-hstore | ^6.37.8 / ^2.3.4 |
| Auth | jsonwebtoken | ^9.0.3 |
| Hashing password | bcrypt | ^6.0.0 |
| Validasi request | zod | ^4.3.6 |
| Dokumentasi API | swagger-ui-express + yaml | ^5.0.1 / ^2.8.3 |
| Cache / OTP / idempotency | ioredis | ^5.10.1 |
| Message broker | amqplib | ^1.0.3 |
| Email OTP | nodemailer | ^8.0.5 |
| Logging | winston | ^3.19.0 |
| Rate limit | express-rate-limit | ^8.3.2 |
| Env | dotenv | ^17.4.2 |
| Dev runner | nodemon | ^3.1.14 |

Runtime yang ditargetkan: **Node.js 20** (lihat `Dockerfile`), database **PostgreSQL 16**
(`docker-compose*.yaml`), Redis 7, RabbitMQ 3.

## Fitur yang ada di kode

**Auth (`src/modules/auth`)**
- Register 2 langkah: `POST /auth/register/request` (kirim OTP 6 digit ke email) lalu
  `POST /auth/register/verify` (verifikasi OTP → user dibuat dengan role `customer`).
  OTP = `crypto.randomInt(100000, 999999)`, disimpan di Redis dengan masa berlaku **300 detik**
  (`otp:register:<email>`, berisi `{ otp, name, passwordHash }` — password sudah di-hash sebelum masuk Redis).
- Login: `bcrypt.compare` terhadap `users.password`, mengembalikan `accessToken` + `refreshToken`.
- Refresh token rotation + revokasi: setiap refresh token disimpan **hash-nya** (SHA-256) di tabel
  `refresh_tokens` beserta `expires_at`. `POST /auth/refresh` hanya menerima token yang masih
  tercatat, belum dicabut, dan belum kedaluwarsa; token lama langsung dicabut saat dipakai
  (rotation) sehingga token bekas pakai akan ditolak. `POST /auth/logout` mencabut token
  (set `revoked_at`) sehingga tidak bisa dipakai lagi.
- Lupa password: `POST /auth/forgot-password/request` (OTP di `otp:forgot:<email>`, 300 detik)
  dan `POST /auth/forgot-password/reset`.
- Rate limit khusus login (20 request / 10 menit) dan refresh (60 request / 10 menit) per IP.
- Hash password memakai bcrypt dengan `BCRYPT_SALT_ROUNDS` (default 10).

**Produk (`src/modules/product`)**
- CRUD lengkap: list, detail, create, update (PATCH), delete.
- List dengan pagination (`page`, `limit` maksimum 100), sorting (`name`, `price`, `created_at`
  dengan format `field:asc|desc`), search (field `name`, `ILIKE %...%`), dan filter harga
  (`minPrice`, `maxPrice`). Respons menyertakan `meta: { page, limit, totalItems, totalPages }`.
- Cache Redis untuk list produk: key
  `products:<page>:<limit>:<sort>:<search>:<searchField>:<minPrice>:<maxPrice>`, TTL **60 detik**,
  dan di-`FLUSH` (`KEYS products:*` lalu `DEL`) saat ada create/update/delete.
- Read memakai **raw SQL** lewat helper `src/database/query.js`; write memakai model Sequelize.

**Order (`src/modules/order`)**
- `POST /orders` wajib login dan **wajib** mengirim header `Idempotency-Key`.
- Idempotency: hasil sukses disimpan 24 jam di `idempotency:result:<key>` (request ulang dengan key
  sama mengembalikan hasil lama tanpa eksekusi ulang), plus lock `idempotency:lock:<key>`
  (`SET ... EX 15 NX`) → jika masih ada request berjalan, dibalas **409 CONFLICT**.
- Semua penulisan order berjalan dalam satu transaksi: `SELECT ... FOR UPDATE` pada produk,
  validasi stok, insert `orders` + `order_items`, lalu decrement stok atomik
  (`UPDATE ... SET stock = stock - n WHERE stock >= n`).
- Setelah commit, event dipublish ke exchange `order.exchange` dengan routing key
  `order.process_payment` (lihat `src/constants/messaging.js`) dan dikonsumsi
  `src/worker/orderConsumer.js`.
- List & detail order: `GET /orders` (pagination `page`/`limit`, admin/staff melihat semua order,
  selain itu hanya order milik sendiri) dan `GET /orders/:id` (bukan pemilik & bukan admin/staff → 403;
  id tidak ada → 404).

**User management (`src/modules/users`, khusus admin)**
- `GET /users` — list user dengan pagination dan filter `role`.
- `PATCH /users/:id/role` — ubah role (`admin`/`staff`/`customer`), divalidasi Zod dan constraint
  `users_role_check` di database. Admin tidak bisa mengubah role dirinya sendiri.

**Infrastruktur aplikasi**
- `GET /health` → `{ "status": "success", "count": 5 }`.
- Swagger UI di `GET /docs`, spesifikasi dibaca dari `docs/openapi.yaml` saat startup.
- Setiap respons menyertakan header `X-Request-Id` (UUID) dan log akses berisi
  `statusCode` + `durationMs`.
- Error handler terpusat: `AppError` → status/kode sesuai jenisnya
  (`NOT_FOUND`, `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `CONFLICT`);
  error tak terduga → `500 INTERNAL_ERROR` dengan pesan generik.
- 404 terpusat untuk route yang tidak ada.

## Struktur folder

```
src/
  app.js                     # setup express: json, requestId, access log, mount router, 404 + error handler
  server.js                  # bootstrap: authenticate DB → ping Redis → connect RabbitMQ → listen
  config/                    # env.js, logger.js (winston), redis.js (ioredis), rabbitmq.js (amqplib), mail.js (nodemailer)
  constants/httpStatus.js    # kumpulan HTTP status + kode error
  database/
    sequelize.js             # koneksi Sequelize (dialect postgres, pool)
    query.js                 # helper raw SQL + log slow query (>= 200ms)
    models/                  # User, Product, Order, OrderItem + relasi di index.js
  middlewares/               # auth.js, validate.js (Zod), errorHandler.js, notFound.js, rateLimit.js, requestId.js
  modules/
    auth/                    # route → controller → service → repository (auth.repository, user.repository)
    product/                 # route → controller → service → repository (+ validation Zod)
    order/                   # route → controller → service → repository (+ validation Zod)
    users/                   # manajemen user admin-only (list, ubah role)
  constants/messaging.js     # nama exchange/queue/routing key RabbitMQ (dipakai publisher & consumer)
  routes/docs.js             # Swagger UI dari docs/openapi.yaml
  utils/                     # AppError.js, httpResponse.js, listQuery.js (builder pagination/filter/sort), log.js
  worker/orderConsumer.js    # consumer RabbitMQ (dijalankan terpisah: npm run worker)
docs/openapi.yaml            # spesifikasi OpenAPI 3.0.3 (sumber Swagger UI)
docker/init/001_schema.sql   # DDL: users, products, orders, order_items, refresh_tokens
docker-compose.yaml          # stack "prod" lokal (api:3000, db:5432)
docker-compose-dev.yaml      # stack dev (api:3002, db:5433) + loki/promtail/grafana
Dockerfile                   # node:20-alpine, CMD node src/server.js
.gitlab-ci.yml               # stage test + deploy (SSH)
test.http                    # kumpulan request manual (VS Code REST Client / JetBrains HTTP client)
```

Pola arsitektur: **route → controller → service → repository**. Route hanya memilih
middleware + controller; controller mengurus HTTP (status + bentuk respons); service memuat
aturan bisnis (validasi stok, idempotency, cache, JWT); repository mengurus akses data
(raw SQL atau model Sequelize).

## Endpoint

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| GET | `/health` | – | Cek hidup aplikasi |
| GET | `/docs` | – | Swagger UI |
| POST | `/auth/register/request` | – | Kirim OTP registrasi `{ name, email, password }` |
| POST | `/auth/register/verify` | – | `{ email, otp }` → buat user + token |
| POST | `/auth/login` | – | `{ email, password }` → token; dibatasi rate limit |
| POST | `/auth/refresh` | – | `{ refreshToken }` → access + refresh token baru (rotasi) |
| POST | `/auth/logout` | – | `{ refreshToken }` → cabut refresh token |
| POST | `/auth/forgot-password/request` | – | `{ email }` → OTP reset |
| POST | `/auth/forgot-password/reset` | – | `{ email, otp, newPassword }` |
| GET | `/products` | – | List produk + pagination/filter/sort/search |
| GET | `/products/:id` | – | Detail produk (id harus UUID) |
| POST | `/products` | Bearer + role `admin`/`staff` | `{ name, price, stock }` |
| PATCH | `/products/:id` | Bearer + role `admin`/`staff` | Minimal satu field |
| DELETE | `/products/:id` | Bearer + role `admin`/`staff` | Hapus produk (409 kalau masih dipakai order) |
| GET | `/orders` | Bearer | List order (`page`, `limit`); admin/staff melihat semua, selain itu hanya milik sendiri |
| GET | `/orders/:id` | Bearer | Detail order; 403 kalau bukan milik sendiri dan role bukan admin/staff |
| POST | `/orders` | Bearer + header `Idempotency-Key` | `{ items: [{ productId, quantity }] }` |
| GET | `/users` | Bearer + role `admin` | List user (`page`, `limit`, `role`) |
| PATCH | `/users/:id/role` | Bearer + role `admin` | `{ role }`; admin tidak bisa mengubah role dirinya sendiri |

Parameter query `/products`: `page` (default 1), `limit` (default 10, maks 100),
`sort` (default `created_at:desc`; pilihan `name`, `price`, `created_at`),
`search`, `searchField` (default `name`), `minPrice`, `maxPrice` (`minPrice <= maxPrice`).

Bentuk respons:

```json
// sukses
{ "success": true, "data": { } }
// error
{ "success": false, "code": "VALIDATION_ERROR", "message": "Validation failed",
  "requestId": "…", "details": { "issues": [] } }
```

## Variabel environment

Semua variabel yang dibaca kode ada di `.env.example`. Isi dulu sebelum menjalankan:

| Variabel | Default di kode | Wajib? |
|---|---|---|
| `NODE_ENV` | `development` | tidak |
| `PORT` | `3000` | tidak |
| `LOG_LEVEL` | `info` | tidak |
| `DB_HOST` | `localhost` | tidak |
| `DB_PORT` | `5432` | tidak |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | – | **ya** |
| `DB_MAX_POOL` | `10` | tidak |
| `JWT_SECRET` | – | **ya** |
| `JWT_EXPIRES_IN` | `1h` | tidak |
| `BCRYPT_SALT_ROUNDS` | `10` | tidak |
| `REFRESH_TOKEN_SECRET` | – | **ya** |
| `REFRESH_TOKEN_EXPIRES_IN` | `7d` | tidak (dipakai juga untuk `expires_at` di tabel `refresh_tokens`) |
| `REDIS_HOST` / `REDIS_PORT` | `redis` / `6379` | tidak (default menyasar nama service docker) |
| `RABBITMQ_HOST` | `rabbitmq` | tidak (default menyasar nama service docker) |
| `MAIL_HOST`, `MAIL_USER`, `MAIL_PASSWORD` | – | **ya** untuk fitur OTP |
| `MAIL_PORT` | `2525` | tidak |

`docker-compose.yaml` dan `docker-compose-dev.yaml` membaca `.env.docker` / `.env.dev.docker`
(keduanya tidak ikut di-commit karena `.gitignore` mengabaikan `.env*`), sedangkan container
database membaca `.env.db.prod` / `.env.db.dev`.

## Menjalankan

Butuh PostgreSQL (skema dari `docker/init/001_schema.sql`), Redis, dan RabbitMQ.

```bash
npm install
cp .env.example .env      # lalu isi nilainya
node src/server.js        # atau: npm run dev (nodemon)
```

Server menolak start jika salah satu dari DB / Redis / RabbitMQ tidak bisa dihubungi —
`src/server.js` memanggil `sequelize.authenticate()`, `redis.ping()`, dan `initRabbit()`
berurutan sebelum `app.listen()`. Swagger UI: `http://localhost:3000/docs`.

Lewat Docker Compose:

```bash
docker compose -f docker-compose-dev.yaml up -d --build   # api di :3002, db di :5433
docker compose up -d --build                               # "prod" lokal: api :3000, db :5432
```

Perintah lain: `npm start` = `node src/server.js`; `npm run dev` = `nodemon src/server.js`;
`npm run worker` = `node src/worker/orderConsumer.js`;
`npm test` = `echo "No test yet" && exit 0`.

## Catatan penting (batasan & hal yang belum ada)

Ditulis apa adanya supaya tidak menyesatkan:

- **Belum ada test otomatis** maupun linter. `npm test` hanya mencetak `No test yet`.
- `.gitlab-ci.yml` punya stage `test` (`npm ci && npm test`) dan stage `deploy` (SSH ke VPS:
  `git pull` + `docker compose up -d --build`, hanya branch `dev`/`main`, memakai variabel
  `VPS_SSH_KEY`, `VPS_HOST`, `VPS_PORT`, `VPS_USER`, `STAGING_PATH`/`PROD_PATH`). Pipeline dan
  keberadaan variabel tersebut belum diverifikasi dari repo ini.
- **Belum ada deployment aktif yang bisa diklaim.** `docs/openapi.yaml` sekarang hanya berisi
  server `http://localhost:3000`; entri IP/domain yang lama sudah dihapus karena tidak terverifikasi hidup.
- **RabbitMQ masih level eksplorasi.** Publisher dan consumer memakai konstanta yang sama
  (`src/constants/messaging.js`: exchange `order.exchange`, routing key `order.process_payment`,
  queue `order.payment.queue`), dan consumer dijalankan sebagai proses terpisah dengan
  `npm run worker` — tidak menyala otomatis bersama `npm start`. Belum ada retry/outbox,
  jadi event yang gagal publish akan hilang.
- **Admin pertama tidak bisa dibuat lewat API**: register selalu menghasilkan role `customer`.
  Ubah sekali secara manual di database, mis. `UPDATE users SET role='admin' WHERE email='...';`
  Setelah itu `PATCH /users/:id/role` bisa dipakai untuk user berikutnya.
- Order belum punya endpoint update status/cancel. `paymentStatus: "PENDING_PAYMENT"` hanya
  nilai yang dikembalikan saat create, bukan kolom di database.
- `npm start` dan `npm run worker` adalah dua proses terpisah; `docker-compose*.yaml` hanya
  menjalankan `src/server.js` (worker tidak ikut dinyalakan).
- Tidak ada tool migrasi (knex/umbrella/sequelize-cli) dan `sequelize.sync()` tidak dipakai;
  perubahan skema dilakukan manual di `docker/init/001_schema.sql` (hanya dijalankan saat volume database baru).
- `docs/openapi.yaml` dibaca relatif terhadap working directory (`fs.readFileSync('docs/openapi.yaml')`),
  jadi server harus dijalankan dari root proyek.
- `test.http` adalah kumpulan request manual dan saat ini **di-ignore** `.gitignore`, jadi tidak
  ikut ter-commit.
- Panel monitoring (loki/promtail/grafana) di `docker-compose-dev.yaml` bergantung pada file
  config di host (`/var/www/apps/monitoring/...`); di `docker-compose.yaml` ketiganya dinonaktifkan (dikomentari).
