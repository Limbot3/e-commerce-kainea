# Dokumentasi Arsitektur, Idempotency & Panduan Deployment — KAINÈA

Dokumen ini menjelaskan rancangan arsitektur sistem terpisah (*Decoupled SPA + REST API*), mekanisme **Idempotency** tingkat produksi, lokalisasi dwibahasa penuh (**ID / EN**), keamanan aplikasi, serta panduan *deployment* ganda:
1. **Cloud Gratis (Vercel + Render)** sebagai *live demo* & *backup* portofolio.
2. **cPanel Hosting (Phusion Passenger + MySQL)** menggunakan domain pribadi Anda.

---

## 1. Prinsip Arsitektur (Architectural Principles)

### A. Decoupled Presentation Tier (`frontend/` — React 18 + Vite + React Router)
- **Clean Extensionless SPA Routing**: Seluruh halaman disajikan tanpa akhiran `.html` (`/`, `/product/:slug`, `/cart`, `/checkout`, `/account`, `/admin`), dilengkapi *redirect* `301` otomatis dari URL `.html` lama melalui konfigurasi Vite, `vercel.json`, `_redirects`, dan `.htaccess`.
- **Full Bilingual Engine (`ID | EN`)**: Kamus terpusat (`src/i18n/translations.js`) dipadukan dengan lokalisasi entitas dinamis (deskripsi produk, teknik tenun, voucher, status pesanan, dan tahapan kurir) serta pengiriman header `Accept-Language` pada setiap *request* ke server.
- **All-Device Responsive Design**: Tata letak adaptif untuk layar desktop lebar, tablet, hingga ponsel kecil tanpa elemen tumpang tindih atau *horizontal overflow*.

### B. Layered Application Tier (`backend/` — Node.js + Express.js)
1. **Routing & Middleware Layer (`src/routes/`, `src/middlewares/`)**: Kontrak URI RESTful, verifikasi JWT (`authenticate`), RBAC (`authorizeRoles`), deduplikasi transaksi (`idempotent`), dan penerjemah pesan respons (`localizeResponseMiddleware`).
2. **Controller Layer (`src/controllers/`)**: Menerima HTTP *request* dan mengembalikan amplop JSON terstandarisasi (`{ success, message, data }`).
3. **Service / Domain Layer (`src/services/`)**: Menyimpan aturan bisnis inti seperti transaksi *checkout* ACID, validasi voucher, kalkulasi tanda tangan *webhook* `SHA-512`, dan simulasi logistik.
4. **Repository / Data Access Layer (`src/repositories/`)**: Kueri SQL terparameterisasi (*prepared statements*) yang kompatibel dengan **MySQL 8 / MariaDB** maupun **Node Native SQLite**.

---

## 2. Arsitektur Idempotency (`Idempotency-Key` & Webhook Deduplication)

Untuk mencegah pesanan ganda, pemotongan stok berulang (*double stock deduction*), atau duplikasi riwayat pembayaran akibat klik ganda maupun gangguan jaringan (*network retry*), KAINÈA menerapkan tiga lapis proteksi idempoten:

```mermaid
sequenceDiagram
    actor Client as React SPA (Checkout / Snap)
    participant API as Idempotency Middleware
    participant DB as Tabel idempotency_keys (UNIQUE Lock)
    participant SVC as Order / Payment Service (ACID TX)

    Client->>API: POST /api/orders/checkout (Header: Idempotency-Key: checkout-uuid)
    API->>API: Hitung SHA-256(method + path + canonical JSON body)
    API->>DB: Cek (scope_key, idempotency_key)
    alt Kunci Belum Ada
        API->>DB: INSERT status = 'PROCESSING' (Atomic Unique Lock)
        API->>SVC: Jalankan Transaksi Checkout & Potong Stok 1x
        SVC-->>API: 201 Created (Data Pesanan)
        API->>DB: UPDATE status = 'COMPLETED' + simpan JSON respons
        API-->>Client: 201 Created (X-Idempotent-Replay: false)
    else Retry dengan Kunci & Payload Sama (COMPLETED)
        DB-->>API: Ditemukan rekaman COMPLETED
        API-->>Client: Replay 201 Created asli (X-Idempotent-Replay: true, stok TIDAK dipotong ulang)
    else Request Paralel Bersamaan (PROCESSING)
        DB-->>API: Status masih PROCESSING
        API-->>Client: 409 Conflict (IDEMPOTENCY_IN_PROGRESS)
    else Kunci Sama tetapi Payload Berbeda
        DB-->>API: request_hash tidak cocok
        API-->>Client: 422 Unprocessable Entity (IDEMPOTENCY_KEY_CONFLICT)
    end
```

- **Webhook State-Machine Idempotency (`POST /api/payments/webhook`)**: Notifikasi *settlement* berulang pada pesanan yang sudah `Paid` dikembalikan secara aman tanpa menduplikasi *event* `PAYMENT_CONFIRMED`, dan notifikasi *out-of-order* (`pending`/`expire`) tidak pernah menurunkan status pesanan yang telah lunas.

---

## 3. Panduan Deployment 1 — Hosting Gratis untuk Portofolio (Render + Vercel)

Skema ini **100% gratis**, otomatis terhubung ke repositori GitHub `github.com/Limbot3/kainea-ecommerce`, dan tidak memerlukan kartu kredit untuk *demo* portofolio:

### Langkah A — Deploy Backend API ke Render (Gratis)
1. Buka [dashboard.render.com](https://dashboard.render.com), klik **New +** &rarr; **Blueprint** (atau **Web Service**).
2. Hubungkan repositori GitHub **`Limbot3/kainea-ecommerce`**.
3. Render akan membaca file `render.yaml` secara otomatis:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**: `DB_DRIVER=sqlite`, `SQLITE_DB_PATH=/tmp/kainea.sqlite`, `CORS_ORIGIN=*`, dan `JWT_SECRET` dibuat otomatis.
4. Salin URL publik API Anda setelah aktif (misal: `https://kainea-api.onrender.com`). Cek kesehatan server di `https://kainea-api.onrender.com/api/health`.

### Langkah B — Deploy Frontend React SPA ke Vercel (Gratis)
1. Buka [vercel.com/new](https://vercel.com/new) dan impor repositori GitHub **`Limbot3/kainea-ecommerce`**.
2. Pada bagian **Configure Project**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: klik *Edit* lalu pilih folder **`frontend`**.
3. Buka bagian **Environment Variables**, tambahkan:
   - **Key**: `VITE_API_BASE_URL`
   - **Value**: `https://kainea-api.onrender.com/api` *(sesuaikan dengan URL Render pada Langkah A)*
4. Klik **Deploy**. File `frontend/vercel.json` otomatis mengatur *clean URL* SPA tanpa `.html`.

---

## 4. Panduan Deployment 2 — Hosting cPanel dengan Domain Pribadi

Anda dapat memilih **Mode Satu Domain** (`https://domainanda.com` melayani Frontend sekaligus `/api`) atau **Mode Subdomain Terpisah** (`https://domainanda.com` + `https://api.domainanda.com`).

### Opsi 2A — Mode Satu Domain via cPanel Node.js Passenger (Paling Praktis)
1. **Siapkan Database MySQL di cPanel**:
   - Buka **MySQL® Databases**, buat database & pengguna baru, berikan *All Privileges*.
   - Buka **phpMyAdmin**, pilih database tersebut, lalu *Import* file `backend/database/schema.sql` (dan opsional `backend/database/seed.sql` — server juga otomatis melakukan *seeding* awal bila tabel kosong).
2. **Build Frontend Secara Lokal**:
   ```bash
   cd frontend
   VITE_API_BASE_URL=/api npm run build
   ```
   Perintah ini menghasilkan folder produksi `frontend/dist/`.
3. **Unggah Proyek ke cPanel**:
   - Unggah folder `backend/` dan `frontend/dist/` ke direktori aplikasi di cPanel (misal `/home/usercpanel/kainea/`).
4. **Konfigurasi Setup Node.js App (Passenger)**:
   - **Node.js Version**: `20.x` atau `22.x`
   - **Application Mode**: `Production`
   - **Application Root**: `kainea/backend`
   - **Application URL**: `domainanda.com`
   - **Application Startup File**: `server.js`
5. **Atur File `backend/.env` di cPanel**:
   ```env
   NODE_ENV=production
   SERVE_FRONTEND_DIST=true
   CORS_ORIGIN=https://domainanda.com
   DB_DRIVER=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_NAME=nama_db_cpanel
   DB_USER=user_db_cpanel
   DB_PASSWORD=sandi_db_cpanel
   JWT_SECRET=ganti_dengan_kunci_acak_panjang_produksi
   ```
6. Klik **Run NPM Install**, lalu klik **Restart** pada halaman Node.js App cPanel. Situs Anda langsung aktif dengan URL bersih di `https://domainanda.com`!

### Opsi 2B — Mode Terpisah (`public_html` untuk React + Subdomain `api.domainanda.com` untuk Node.js)
1. Arahkan *Setup Node.js App* di cPanel ke subdomain **`api.domainanda.com`** (`Application Root`: `kainea/backend`, `SERVE_FRONTEND_DIST=false`, `CORS_ORIGIN=https://domainanda.com`).
2. Di komputer lokal, jalankan:
   ```bash
   cd frontend
   VITE_API_BASE_URL=https://api.domainanda.com/api npm run build
   ```
3. Unggah seluruh isi folder **`frontend/dist/`** (termasuk file tersembunyi **`.htaccess`**) ke dalam **`public_html/`** domain utama Anda. File `.htaccess` otomatis menangani *clean URL* React Router tanpa `.html`.
