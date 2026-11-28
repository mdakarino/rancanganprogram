-- ==============================================================================
-- FILE: backend/database/schema.sql
-- DESKRIPSI: SKEMA BASIS DATA SQL MURNI (POSTGRESQL - APOTEK_DB)
-- TUJUAN PEMBELAJARAN:
-- Definisi DDL (Data Definition Language) SQL standar tanpa Prisma.
-- File ini bisa Anda buka & jalankan langsung di pgAdmin, DBeaver, atau Query Laragon.
-- ==============================================================================

-- -----------------------------------------------------------------------------
-- 1. TABEL: categories (Kategori Obat)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,                          -- Angka auto-increment otomatis (1, 2, 3...)
    name VARCHAR(255) NOT NULL UNIQUE,              -- Nama kategori, wajib unik (tidak boleh kembar)
    description TEXT,                               -- Deskripsi kategori (boleh kosong / NULL)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, -- Waktu pembuatan data
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP  -- Waktu terakhir data diedit
);

-- -----------------------------------------------------------------------------
-- 2. TABEL: medicines (Master Data Obat & Stok Fisik)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS medicines (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) NOT NULL UNIQUE,              -- Kode Barcode / SKU obat (misal: "OBT-001")
    name VARCHAR(255) NOT NULL,                     -- Nama dagang obat
    generic_name VARCHAR(255),                      -- Nama zat aktif generik (misal: "Paracetamol")
    category_id INTEGER NOT NULL,                   -- Foreign Key ke tabel categories
    unit VARCHAR(50) NOT NULL,                      -- Satuan: Strip, Botol, Box, Tablet, Pcs
    purchase_price NUMERIC(12, 2) NOT NULL,         -- Harga beli modal dari distributor (HPP)
    selling_price NUMERIC(12, 2) NOT NULL,          -- Harga jual eceran apotek ke kasir
    stock INTEGER NOT NULL DEFAULT 0,               -- Jumlah fisik obat saat ini di apotek
    min_stock INTEGER NOT NULL DEFAULT 10,          -- Ambang batas peringatan stok menipis
    expiry_date TIMESTAMP WITH TIME ZONE NOT NULL,  -- Tanggal kedaluwarsa resmi dari pabrik
    prescription_required BOOLEAN NOT NULL DEFAULT false, -- True jika obat keras wajib resep
    location VARCHAR(100),                          -- Lokasi rak fisik penyimpanan (misal: "Rak A-01")
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Foreign Key Constraint (Integritas Relasi):
    CONSTRAINT fk_medicines_category 
        FOREIGN KEY (category_id) 
        REFERENCES categories(id) 
        ON UPDATE CASCADE 
        ON DELETE RESTRICT
);

-- Indexing untuk mempercepat pencarian obat di kasir (Query Optimization):
CREATE INDEX IF NOT EXISTS idx_medicines_category_id ON medicines(category_id);
CREATE INDEX IF NOT EXISTS idx_medicines_expiry_date ON medicines(expiry_date);
CREATE INDEX IF NOT EXISTS idx_medicines_prescription_required ON medicines(prescription_required);

-- -----------------------------------------------------------------------------
-- 3. TABEL: transactions (Header Faktur / Nota Transaksi Kasir)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    invoice_number VARCHAR(100) NOT NULL UNIQUE,    -- Nomor faktur nota (misal: "INV-20261125-0001")
    cashier_name VARCHAR(255) NOT NULL DEFAULT 'Kasir Apotek',
    customer_name VARCHAR(255) NOT NULL DEFAULT 'Pelanggan Umum',
    is_prescription BOOLEAN NOT NULL DEFAULT false, -- Apakah menggunakan lembar resep dokter?
    doctor_name VARCHAR(255),                       -- Nama dokter penulis resep (opsional)
    prescription_number VARCHAR(100),               -- Nomor lembar resep dokter (opsional)
    payment_method VARCHAR(50) NOT NULL DEFAULT 'CASH', -- Metode bayar: CASH, QRIS, TRANSFER
    total_amount NUMERIC(12, 2) NOT NULL,           -- Grand Total tagihan yang harus dibayar
    paid_amount NUMERIC(12, 2) NOT NULL,            -- Nominal uang tunai/transfer yang diserahkan
    change_amount NUMERIC(12, 2) NOT NULL,          -- Nominal uang kembalian (paid - total)
    notes TEXT,                                     -- Catatan aturan pakai obat dari apoteker
    status VARCHAR(50) NOT NULL DEFAULT 'COMPLETED',-- Status faktur: COMPLETED atau CANCELLED
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);

-- -----------------------------------------------------------------------------
-- 4. TABEL: transaction_items (Rincian Item Obat yang Dibeli)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transaction_items (
    id SERIAL PRIMARY KEY,
    transaction_id INTEGER NOT NULL,                -- Relasi ke faktur induk (transactions)
    medicine_id INTEGER NOT NULL,                   -- Relasi ke obat yang dibeli (medicines)
    medicine_name VARCHAR(255) NOT NULL,            -- Snapshot nama obat saat transaksi terjadi
    unit_price NUMERIC(12, 2) NOT NULL,             -- Snapshot harga satuan saat transaksi terjadi
    quantity INTEGER NOT NULL,                      -- Kuantitas jumlah strip/botol yang dibeli
    subtotal NUMERIC(12, 2) NOT NULL,               -- Hasil kali: unit_price * quantity

    -- Relasi ke transactions: Jika faktur dihapus, rincian item ikut terhapus (CASCADE)
    CONSTRAINT fk_transaction_items_transaction 
        FOREIGN KEY (transaction_id) 
        REFERENCES transactions(id) 
        ON UPDATE CASCADE 
        ON DELETE CASCADE,

    -- Relasi ke medicines: Mencegah obat dihapus jika sudah ada di riwayat nota (RESTRICT)
    CONSTRAINT fk_transaction_items_medicine 
        FOREIGN KEY (medicine_id) 
        REFERENCES medicines(id) 
        ON UPDATE CASCADE 
        ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction_id ON transaction_items(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_medicine_id ON transaction_items(medicine_id);
