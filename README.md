# KAINÈA — Contemporary Nusantara Heritage E-Commerce Platform

Platform web *e-commerce full-stack* yang dirancang untuk digitalisasi, kurasi, dan transaksi produk fesyen wastra daerah Indonesia (khususnya tenun ikat, songket, dan pahikung Nusa Tenggara Timur). Proyek ini dibangun dengan **arsitektur berlapis (*Layered Architecture*)**, skema basis data relasional ter-normalisasi (**3NF**), serta alur belanja *end-to-end* sesuai standar industri *e-commerce* modern.

> Dokumentasi teknis mendalam mengenai urutan transaksi, keamanan, dan *deployment* tersedia pada [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Konsep Bisnis & Alur E-Commerce

**KAINÈA** menjembatani karya perajin Alat Tenun Bukan Mesin (ATBM) daerah dengan pasar fesyen modern melalui tiga pilar koleksi utama:
- **Women (*The Makers*)**: Gaun, *blazer* tenun struktural, rompi ikat, dan setelan siap pakai wanita.
- **Men (*The Keepers*)**: Jaket *cropped* Pahikung, mantel indigo Sabu, *bomber* Sumba, dan celana *tailored* tenun pria.
- **Accessories (*The Storytellers*)**: Tas kulit berfuring tenun ikat serta perhiasan dan selendang sulam kepulauan.

### Alur Pengguna Standar E-Commerce (*End-to-End Clean URL SPA Journey*)
1. **Eksplorasi & Penemuan Katalog (`/`)**: Pengunjung (termasuk *guest* tanpa *login*) dapat memfilter kategori, mencari nama/motif/daerah asal tenun, mengurutkan harga, serta menyimpan produk ke *Wishlist*.
2. **Inspeksi Detail & Varian Ukuran (`/product/:slug`)**: Menampilkan galeri foto, informasi daerah asal wastra, teknik tenun, panduan perawatan, ketersediaan stok *real-time*, serta pemilih ukuran (`S`, `M`, `L`, `XL`, atau `All Size`).
3. **Tas Belanja & Kode Voucher (`/cart` & *Mini-Cart Drawer*)**: Pengelolaan kuantitas per ukuran produk serta validasi kode promo aktif (`KAINEA10`, `NUSANTARA100`) langsung ke API.
4. **Checkout Transaksional & Snap Payment Gateway Simulator (`/checkout`)**: Pengisian alamat pengiriman atau *Pickup in Boutique*, pemilihan kurir ekspedisi, serta jendela interaktif **KAINÈA Snap Payment Simulator** yang menghasilkan **QRIS dinamis asli** (via pustaka `qrcode`), nomor *Virtual Account* (BCA, Mandiri, BNI, BRI), simulasi Kartu Kredit 3D Secure (OTP `112233`), E-Wallet, serta verifikasi *webhook* `SHA-512` layaknya Midtrans Snap.
5. **Retention Psychology / Exit-Intent Engine (`STAY15`)**: Mekanisme psikologi konversi yang menampilkan *popup* penawaran terbatas berwaktu mundur (`STAY15` — diskon 15%) ketika pengunjung menggerakkan kursor hendak menutup tab (*exit-intent*) atau menekan tombol tutup (`×`) / keluar saat masih memiliki item di keranjang tanpa promo.
6. **Portal Pelanggan & Pelacakan Pesanan (`/account`)**: Pembaruan buku alamat utama, pelacakan *timeline* pengiriman, pencetakan *Invoice* resmi, pembukaan ulang *Snap Payment Simulator* untuk pesanan *Pending*, pembatalan pesanan (dengan pengembalian stok otomatis), hingga konfirmasi pesanan diterima.
7. **Backoffice Admin Console (`/admin`)**: Ringkasan KPI bisnis (*Revenue*, jumlah pesanan, peringatan stok menipis), CRUD produk penuh (*Create, Read, Update, Delete*), manajemen status pembayaran & logistik pesanan, serta direktori pelanggan.

---

## Arsitektur Sistem & Metodologi

### 1. Diagram Arsitektur Berlapis (*System Architecture*)

```mermaid
flowchart LR
    subgraph Client["Presentation Tier (Frontend)"]
        UI["HTML5 + Editorial CSS3<br/>(Storefront, PDP, Cart, Checkout, User, Admin)"]
        State["Modular Vanilla JS<br/>(config • state • api • components)"]
        UI --> State
    end

    subgraph Server["Application Tier (Node.js + Express.js)"]
        Routes["REST API Routes & Middlewares<br/>(CORS, JWT Auth, RBAC Guard)"]
        Ctrl["Controllers<br/>(HTTP Request / JSON Envelope)"]
        Svc["Domain Services<br/>(ACID Checkout, Voucher, Stock Rules)"]
        Repo["Data Repositories<br/>(Parameterized SQL Queries)"]
        Routes --> Ctrl --> Svc --> Repo
    end

    subgraph Data["Persistence Tier (3NF SQL)"]
        MySQL[("MySQL 8 / MariaDB<br/>(Production / cPanel)")]
        SQLite[("Node Native SQLite<br/>(Zero-Config Local & Test)")]
    end

    State <-->|"RESTful JSON (/api/*)"| Routes
    Repo --> MySQL
    Repo --> SQLite
```

### 2. Metodologi Rekayasa Perangkat Lunak
- **Decoupled Clean-URL SPA (`React 18 + Vite + React Router`)**: Seluruh navigasi berjalan mulus tanpa akhiran `.html` (`/`, `/product/:slug`, `/cart`, `/checkout`, `/account`, `/admin`) serta responsif penuh di semua ukuran layar (*mobile, tablet, desktop*).
- **Full Bilingual Localization (`ID | EN`)**: Seluruh elemen antarmuka, deskripsi produk & teknik tenun, voucher, status pesanan, pelacakan kurir, hingga pesan *error* API mendukung pergantian bahasa **Indonesia (`ID`)** dan **Inggris (`EN`)** secara *real-time*.
- **End-to-End Idempotency (`Idempotency-Key` + Webhook Deduplication)**: Melindungi transaksi *checkout*, simulasi pembayaran, pembatalan stok, dan *webhook* dengan kunci unik tingkat basis data (`idempotency_keys`) untuk mencegah pesanan ganda atau pemotongan stok berulang saat terjadi *double-click* maupun *network retry*.
- **ACID Transactional Integrity & Dual-Database Portability**: Mendukung **MySQL 8 / MariaDB** untuk produksi **cPanel** sekaligus **SQLite bawaan Node.js** untuk pengembangan lokal dan *deployment* cloud gratis (**Render + Vercel**).
- **Automated Integration Testing**: Dilengkapi rangkaian tes integrasi (`npm test`) menggunakan `node:test` yang memverifikasi autentikasi, RBAC, CRUD produk, kalkulasi voucher, *idempotency*, dwibahasa API, dan siklus hidup pesanan.

---

## Desain Basis Data Relasional (3NF ERD)

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    CATEGORIES ||--o{ PRODUCTS : classifies
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : referenced_in

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string phone
        string address
        string role "customer | admin"
    }
    CATEGORIES {
        int id PK
        string name
        string slug UK
        string pillar_title
    }
    PRODUCTS {
        int id PK
        int category_id FK
        string sku UK
        string name
        string slug UK
        string origin_region
        string weaving_type
        bigint price
        int stock
        json sizes_json
        string status "active | draft | archived"
    }
    VOUCHERS {
        int id PK
        string code UK
        string discount_type "percentage | fixed"
        bigint discount_value
        bigint min_purchase
    }
    ORDERS {
        int id PK
        string order_number UK
        int user_id FK
        string delivery_method
        string courier_name
        bigint subtotal
        bigint discount_amount
        bigint shipping_cost
        bigint grand_total
        string payment_status "Pending | Paid | Failed | Refunded"
        string shipping_status "Pending | Processing | Shipped | Delivered | Cancelled"
    }
    ORDER_ITEMS {
        int id PK
        int order_id FK
        int product_id FK
        string product_name
        string product_sku
        string selected_size
        bigint unit_price
        int quantity
        bigint line_total
    }
```

---

## Siklus Hidup Pesanan (*Order Lifecycle*)

```mermaid
stateDiagram-v2
    [*] --> Pending : Checkout Dibuat (Stok Dikurangi)
    Pending --> Processing : Pembayaran Dikonfirmasi (Paid)
    Pending --> Cancelled : Dibatalkan Pelanggan/Admin (Stok Dikembalikan)
    Processing --> Shipped : Diserahkan ke Ekspedisi oleh Admin
    Shipped --> Delivered : Dikonfirmasi Diterima oleh Pelanggan/Admin
    Delivered --> [*]
    Cancelled --> [*]
```

---

## Struktur Direktori

```text
E-Commerece-KAINEA/
├── backend/
│   ├── database/
│   │   ├── schema.sql              # Skema DDL MySQL 8.0+ (3NF)
│   │   └── seed.sql                # Data awal kategori, voucher, & 14 produk kurasi
│   ├── src/
│   │   ├── config/                 # Konfigurasi environment, Dual-DB adapter, & seed data
│   │   ├── controllers/            # HTTP Controllers (auth, product, order, admin)
│   │   ├── middlewares/            # JWT Authentication, RBAC Guard, & Error Handler
│   │   ├── repositories/           # Data Access Layer (SQL queries)
│   │   ├── routes/                 # Definisi endpoint RESTful (/api/*)
│   │   ├── services/               # Business Logic & Transactional Services
│   │   ├── utils/                  # Kriptografi (scrypt + HS256 JWT) & helper respons
│   │   └── app.js                  # Inisialisasi Express, CORS, Security Headers, Static
│   ├── tests/
│   │   └── api.test.js             # Automated Integration Test Suite (node:test)
│   ├── .env.example                # Template variabel lingkungan
│   ├── package.json
│   └── server.js                   # Entry point server & graceful shutdown
├── frontend/
│   ├── assets/images/              # Fotografi editorial koleksi wastra KAINÈA
│   ├── css/                        # Stylesheet modular berbasis CSS Design Tokens
│   ├── js/                         # Modul JS (config, state, api, components, page controllers)
│   ├── index.html                  # Beranda & Katalog Interaktif
│   ├── product.html                # Halaman Detail Produk & Pemilih Ukuran
│   ├── cart.html                   # Tas Belanja & Validasi Kode Promo
│   ├── payment.html                # Halaman Checkout & Simulasi Pembayaran
│   ├── user.html                   # Portal Akun Pelanggan, Pelacakan, & Invoice
│   └── admin.html                  # Konsol Backoffice Admin (KPI, CRUD, Order Workflow)
├── docs/
│   └── ARCHITECTURE.md             # Dokumentasi arsitektur & panduan deployment produksi
└── README.md
```

---

## Spesifikasi Endpoint REST API

| Metode | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Status kesehatan server & driver basis data aktif |
| `GET` | `/api/categories` | Publik | Daftar pilar kategori beserta jumlah produk aktif |
| `GET` | `/api/products` | Publik | Katalog produk aktif (`?category=&search=&sort=&featured=`) |
| `GET` | `/api/products/:identifier` | Publik | Detail produk berdasarkan ID, `slug`, atau `sku` + produk serupa |
| `POST` | `/api/vouchers/validate` | Publik | Validasi kode promo terhadap subtotal keranjang |
| `POST` | `/api/auth/register` | Publik | Registrasi akun pelanggan baru |
| `POST` | `/api/auth/login` | Publik | Autentikasi pengguna & penerbitan token JWT |
| `GET` | `/api/auth/me` | Login | Mengambil profil & alamat tersimpan pengguna |
| `PUT` | `/api/auth/me` | Login | Memperbarui profil & alamat pengiriman utama |
| `POST` | `/api/orders/checkout` | Login | Membuat pesanan baru secara transaksional & memotong stok |
| `GET` | `/api/orders/my-orders` | Login | Riwayat pesanan milik pengguna yang sedang aktif |
| `POST` | `/api/orders/:id/pay` | Login | Konfirmasi pembayaran pesanan (`Pending` -> `Paid`) |
| `POST` | `/api/orders/:id/confirm-delivery` | Login | Konfirmasi penerimaan barang (`Shipped` -> `Delivered`) |
| `POST` | `/api/orders/:id/cancel` | Login | Membatalkan pesanan & mengembalikan kuota stok produk |
| `GET` | `/api/admin/overview` | Admin | Metrik KPI pendapatan, pesanan terbaru, & peringatan stok tipis |
| `GET` | `/api/products/all` | Admin | Daftar seluruh produk (termasuk `draft` & `archived`) |
| `POST` | `/api/products` | Admin | Menambahkan produk baru ke katalog |
| `PUT` | `/api/products/:id` | Admin | Memperbarui data, harga, status, atau stok produk |
| `DELETE` | `/api/products/:id` | Admin | Menghapus produk dari katalog |
| `GET` | `/api/orders` | Admin | Daftar seluruh pesanan pelanggan dengan filter status |
| `PUT` | `/api/orders/:id/status` | Admin | Memperbarui status pembayaran atau pengiriman pesanan |
| `GET` | `/api/admin/users` | Admin | Direktori pengguna beserta ringkasan total transaksi |

---

## Cara Menjalankan Proyek Secara Lokal (*Quick Start*)

### Prasyarat
- **Node.js v22+** (direkomendasikan untuk dukungan langsung `node:sqlite` bawaan tanpa konfigurasi eksternal) atau **MySQL 8.0+** bila menggunakan mode MySQL.

### Langkah Menjalankan (Arsitektur Terpisah: React + Vite & Node.js API)
```bash
# Terminal 1 — Jalankan Server Backend API (http://localhost:8080)
cd backend
npm install
npm run dev

# Terminal 2 — Jalankan Server Frontend React + Vite (http://localhost:3000)
cd frontend
npm install
npm run dev
```

Buka peramban di **`http://localhost:3000`** — seluruh navigasi berjalan sebagai *Single-Page Application* (SPA) dengan **URL bersih tanpa nama file `.html`** (`/`, `/product/:slug`, `/cart`, `/checkout`, `/account`, `/admin`).

### Akun Demo & Kode Voucher Uji Coba

| Peran | Email | Kata Sandi | Keterangan |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@kainea.id` | `Admin123!` | Akses penuh ke Konsol Admin (`admin.html`) |
| **Pelanggan** | `customer@kainea.id` | `Customer123!` | Dilengkapi alamat contoh & riwayat pesanan awal |

- **Kode Promo Aktif**:
  - `KAINEA10` — Diskon 10% (maksimal potongan Rp 250.000, minimum belanja Rp 1.000.000)
  - `NUSANTARA100` — Potongan langsung Rp 100.000 (minimum belanja Rp 1.500.000)

---

## Panduan Hosting Portofolio (100% Gratis Tanpa Kartu di Vercel & cPanel Domain Pribadi)

Proyek ini telah dikonfigurasi siap pakai untuk **dua skema hosting sekaligus**:
1. **Hosting Cloud 100% Gratis Tanpa Kartu Kredit (Full-Stack di Vercel Hobby)**:
   - Melalui [`vercel.json`](vercel.json) dan *Serverless Function* [`api/index.js`](api/index.js), **Frontend React SPA sekaligus Backend Express REST API + SQLite Auto-Seed** berjalan bersama dalam **satu proyek Vercel gratis** tanpa memerlukan Render atau kartu kredit.
   - Cukup buka [vercel.com/new](https://vercel.com/new), *Import* repositori `Limbot3/e-commerce-kainea`, biarkan **Root Directory = `./`**, lalu klik **Deploy**.
2. **Hosting cPanel dengan Domain Sendiri (`Phusion Passenger + SQLite/MySQL` atau `public_html`)**:
   - Mendukung mode satu domain penuh via **Setup Node.js App** (`SERVE_FRONTEND_DIST=true`) maupun mode statis `public_html/.htaccess`.

> Panduan teknis lengkap arsitektur tersedia di **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

---

## Tech Stack
- **Frontend**: React 18, Vite 5, React Router 6 (Clean URLs), Custom Bilingual Engine (`ID | EN`), Responsive CSS Design Tokens.
- **Backend**: Node.js, Express.js, Layered Architecture (*Routes, Controllers, Services, Repositories*), Database-Backed `Idempotency-Key` Middleware.
- **Database**: MySQL (`mysql2/promise` Pool) & SQLite (`node:sqlite` Built-in Adapter).
- **Security & Testing**: Native `crypto.scrypt` Password KDF, RFC-7519 `HS256` JWT, Role-Based Access Control (RBAC), SHA-512 Webhook Signature, Node.js Native Test Runner (`node:test`).
