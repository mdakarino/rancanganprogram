# PANDUAN LENGKAP & ALUR SISTEM BACKEND POS APOTEK (JAVASCRIPT MURNI & SQL MURNI)

Dokumen ini menjelaskan arsitektur backend aplikasi POS Apotek yang menggunakan **JavaScript Murni (`.js`)** dan **SQL Murni (Raw SQL)** melalui driver resmi PostgreSQL **`pg` (node-postgres)** tanpa TypeScript dan tanpa Prisma ORM.

Pendekatan ini sengaja disesuaikan dengan kurikulum kuliah **Sistem Basis Data**, sehingga Anda dapat mempraktikkan langsung query SQL yang sering dipelajari di bangku kuliah (SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, BEGIN, COMMIT, ROLLBACK) dengan sintaks JavaScript standar yang ramah pemula.

---

## 📍 1. DI MANA LETAK BACKEND-NYA?

Dalam framework **Next.js (App Router)**, backend dan frontend berada dalam satu kesatuan project:

```text
📁 Proyek POS Apotek
│
├── 📁 src/app/api/             <-- SELURUH BACKEND API ADA DI SINI (JS & SQL MURNI)
│   ├── 📁 categories/route.js  <-- SQL: SELECT with LEFT JOIN & GROUP BY, INSERT RETURNING
│   ├── 📁 medicines/route.js   <-- SQL: Dynamic SELECT with ILIKE $1, INSERT INTO
│   ├── 📁 medicines/[id]/      <-- SQL: SELECT by ID, Dynamic UPDATE, DELETE with check
│   ├── 📁 transactions/        <-- JANTUNG KASIR: BEGIN, SELECT FOR UPDATE, UPDATE stock, COMMIT/ROLLBACK
│   └── 📁 dashboard/route.js   <-- SQL: Agregasi SUM, COUNT, CASE WHEN
│
├── 📁 src/lib/db.js            <-- PENGHUBUNG DATABASE: Connection Pool pg (node-postgres)
│
└── 📁 backend/                 <-- 📂 FOLDER DUPLIKAT KHUSUS PEMBELAJARAN
    ├── 📖 PANDUAN_DAN_ALUR_SISTEM.md  <-- Panduan ini
    ├── 📁 database/
    │   ├── schema.sql          <-- File DDL SQL Murni (Bisa dibuka di pgAdmin/DBeaver)
    │   ├── seed.sql            <-- File query SQL untuk mengisi data awal (dummy data)
    │   └── seed.js             <-- Script Node.js untuk mengeksekusi seed data
    └── 📁 routes/              <-- Salinan kode endpoint dengan penjelasan baris per baris (.js)
```

---

## 🧠 2. MENGAPA JAVASCRIPT & SQL MURNI LEBIH MUDAH DIPAHAMI?

| Fitur | Pendekatan Sebelumnya (TS + Prisma) | Pendekatan Sekarang (JS Murni + SQL) |
|---|---|---|
| **Bahasa Pemrograman** | TypeScript (wajib tipe data, interface, generic) | **JavaScript Murni** (fleksibel, langsung paham) |
| **Bahasa Query** | Sintaks khusus Prisma (`findMany`, `include`, dll.) | **SQL Standar** (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) |
| **Penyimpanan Skema** | File `schema.prisma` yang abstrak | **File SQL DDL** (`backend/database/schema.sql`) |
| **Kontrol Transaksi** | `prisma.$transaction(callback)` | **Perintah SQL Nyata**: `BEGIN`, `COMMIT`, `ROLLBACK` |
| **Kompatibilitas Kuliah** | Terlalu banyak abstraksi "magic" | **Persis sama dengan materi kuliah Basis Data** |

---

## 🔄 3. BAGAIMANA ALUR TRANSAKSI KASIR BEKERJA (SQL MURNI)?

Ketika kasir menekan tombol **"Proses Transaksi & Simpan"** di frontend:

```
[ FRONTEND ] 
   │  Mengirim JSON: { paidAmount: 50000, items: [{ medicineId: 1, quantity: 2 }] }
   ▼
[ BACKEND API (src/app/api/transactions/route.js) ]
   │
   │  1. Pinjam 1 koneksi khusus dari Pool: 
   │     const client = await pool.connect();
   │
   │  2. Mulai sesi transaksi database:
   │     await client.query("BEGIN");
   │
   │  3. Kunci baris obat agar stok tidak bentrok (Row-Level Locking):
   │     SELECT * FROM medicines WHERE id = $1 FOR UPDATE;
   │
   │  4. Validasi stok & masa kedaluwarsa di memori server:
   │     - Apakah stock >= quantity?
   │     - Apakah expiry_date > NOW()?
   │
   │  5. Kurangi stok fisik obat langsung dengan SQL:
   │     UPDATE medicines SET stock = stock - $1 WHERE id = $2;
   │
   │  6. Simpan faktur nota ke tabel transactions:
   │     INSERT INTO transactions (...) VALUES (...) RETURNING *;
   │
   │  7. Simpan detail item ke tabel transaction_items:
   │     INSERT INTO transaction_items (...) VALUES (...);
   │
   │  8. JIKA SEMUA BERHASIL:
   │     await client.query("COMMIT");   <-- Simpan Permanen!
   │
   │  9. JIKA ADA SATU SAJA YANG GAGAL / STOK KURANG:
   │     await client.query("ROLLBACK"); <-- Batalkan Semua! Stok Aman!
   │
   │  10. Kembalikan koneksi ke pool:
   │      client.release();
   ▼
[ POSTGRESQL DATABASE (apotek_db di Laragon) ]
```

---

## 🛡️ 4. KEAMANAN SQL: MENGAPA MENGGUNAKAN `$1, $2` BUKAN STRING CONCAT?

Dalam semua query, Anda akan melihat tanda `$1`, `$2`, dst:
```javascript
// CARA YANG BENAR (Aman dari SQL Injection):
await query("SELECT * FROM medicines WHERE id = $1", [medicineId]);

// JANGAN PERNAH MENULIS SEPERTI INI (Bahaya SQL Injection!):
// await query(`SELECT * FROM medicines WHERE id = ${medicineId}`);
```
Dengan parameter `$1`, driver `pg` akan secara otomatis membersihkan dan meng-escape karakter berbahaya yang dikirim oleh pengguna nakal.

