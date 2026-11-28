-- ==============================================================================
-- FILE: backend/database/seed.sql
-- DESKRIPSI: DATA AWAL (SEED DATA) SQL MURNI UNTUK APOTEK_DB
-- TUJUAN PEMBELAJARAN:
-- Query INSERT SQL murni untuk mengisi data contoh kategori, master obat, dan 4 transaksi sampel.
-- Anda bisa menjalankan query ini langsung di pgAdmin / Laragon Query.
-- ==============================================================================

-- 1. Bersihkan data lama jika ada (urutan child ke parent agar tidak melanggar foreign key)
DELETE FROM transaction_items;
DELETE FROM transactions;
DELETE FROM medicines;
DELETE FROM categories;

-- Reset sequence id (auto increment) ke 1 kembali
ALTER SEQUENCE IF EXISTS categories_id_seq RESTART WITH 1;
ALTER SEQUENCE IF EXISTS medicines_id_seq RESTART WITH 1;
ALTER SEQUENCE IF EXISTS transactions_id_seq RESTART WITH 1;
ALTER SEQUENCE IF EXISTS transaction_items_id_seq RESTART WITH 1;

-- 2. Insert Data Kategori
INSERT INTO categories (id, name, description) VALUES
(1, 'Obat Bebas (Hijau)', 'Obat yang dapat dibeli bebas tanpa resep dokter'),
(2, 'Obat Bebas Terbatas (Biru)', 'Obat keras dengan tanda peringatan khusus, dapat dibeli tanpa resep dengan batas wajar'),
(3, 'Obat Keras (Merah / K)', 'Wajib menggunakan resep dokter resmi dari klinik/rumah sakit'),
(4, 'Vitamin & Suplemen', 'Multivitamin dan suplemen penjaga daya tahan tubuh'),
(5, 'Alat Kesehatan & P3K', 'Plester, antiseptik, kassa, dan perlengkapan medis ringan');

-- Sesuaikan sequence categories setelah insert manual id
SELECT setval('categories_id_seq', (SELECT MAX(id) FROM categories));

-- 3. Insert Master Data Obat (10 Data Obat Lengkap)
INSERT INTO medicines (
    code, name, generic_name, category_id, unit, 
    purchase_price, selling_price, stock, min_stock, 
    expiry_date, prescription_required, location
) VALUES
('OBT-001', 'Paracetamol 500mg (Sanmol)', 'Paracetamol', 1, 'Strip', 4000.00, 6500.00, 45, 10, NOW() + INTERVAL '18 months', false, 'Rak A-01'),
('OBT-002', 'Bodrex Extra Tablet', 'Paracetamol + Caffeine', 1, 'Strip', 3000.00, 5000.00, 30, 10, NOW() + INTERVAL '12 months', false, 'Rak A-01'),
('OBT-003', 'OBH Combi Batuk Berdahak 100ml', 'Guaifenesin + Succus Liquiritiae', 2, 'Botol', 16000.00, 21500.00, 18, 5, NOW() + INTERVAL '14 months', false, 'Rak B-02 (Sirup)'),
('OBT-004', 'Antasida Doen Tablet Kunyah', 'Aluminium Hidroksida + Magnesium Hidroksida', 1, 'Strip', 2500.00, 4500.00, 6, 15, NOW() + INTERVAL '10 months', false, 'Rak A-02'),
('OBT-005', 'Amoxicillin 500mg Kimia Farma', 'Amoxicillin Trihydrate', 3, 'Strip', 6000.00, 10000.00, 25, 10, NOW() + INTERVAL '24 months', true, 'Rak Khusus Obat Keras (C-01)'),
('OBT-006', 'Cetirizine 10mg', 'Cetirizine Hydrochloride', 2, 'Strip', 4500.00, 8000.00, 22, 8, NOW() + INTERVAL '15 months', false, 'Rak A-03 (Alergi)'),
('OBT-007', 'Enervon-C 30 Tablet', 'Vitamin C + B Kompleks', 4, 'Botol', 35000.00, 46000.00, 12, 5, NOW() + INTERVAL '20 months', false, 'Etalase Depan (Vitamin)'),
('OBT-008', 'Betadine Antiseptic Solution 60ml', 'Povidone Iodine 10%', 5, 'Botol', 28000.00, 36000.00, 14, 5, NOW() + INTERVAL '16 months', false, 'Rak P3K'),
('OBT-009', 'Hansaplast Plester Kain Roll', 'Plester Elastis', 5, 'Pcs', 7500.00, 11000.00, 40, 10, NOW() + INTERVAL '36 months', false, 'Rak P3K'),
('OBT-010', 'Ciprofloxacin 500mg', 'Ciprofloxacin HCl', 3, 'Strip', 8000.00, 14000.00, 3, 10, NOW() + INTERVAL '2 months', true, 'Rak Khusus Obat Keras (C-02)');

-- 4. Sample Transaksi Awal Kasir (4 Data Transaksi)
INSERT INTO transactions (
    id, invoice_number, cashier_name, customer_name, 
    is_prescription, payment_method, total_amount, paid_amount, change_amount, 
    notes, status, created_at
) VALUES 
(
    1, 'INV-20261124-0001', 'Budi (Kasir)', 'Ibu Siti', 
    false, 'CASH', 18000.00, 20000.00, 2000.00, 
    'Pembelian obat pereda demam keluarga', 'COMPLETED', NOW() - INTERVAL '1 day'
),
(
    2, 'INV-20261125-0001', 'Budi (Kasir)', 'Pak Joko', 
    false, 'CASH', 32500.00, 50000.00, 17500.00, 
    'Batuk pilek dan luka ringan', 'COMPLETED', NOW() - INTERVAL '5 hours'
),
(
    3, 'INV-20261125-0002', 'Siti (Kasir)', 'Ibu Rini', 
    false, 'QRIS', 82000.00, 82000.00, 0.00, 
    'Vitamin daya tahan tubuh dan antiseptik P3K', 'COMPLETED', NOW() - INTERVAL '2 hours'
),
(
    4, 'INV-20261125-0003', 'Budi (Kasir)', 'Bpk. Hendra', 
    true, 'TRANSFER', 24500.00, 25000.00, 500.00, 
    'Resep Dr. Andi Sp.PD: Antibiotik dan maag', 'COMPLETED', NOW() - INTERVAL '30 minutes'
);

SELECT setval('transactions_id_seq', (SELECT MAX(id) FROM transactions));

-- 5. Rincian Item Transaksi Sampel
INSERT INTO transaction_items (
    transaction_id, medicine_id, medicine_name, unit_price, quantity, subtotal
) VALUES
-- Transaksi 1: 2 Paracetamol + 1 Bodrex
(1, 1, 'Paracetamol 500mg (Sanmol)', 6500.00, 2, 13000.00),
(1, 2, 'Bodrex Extra Tablet', 5000.00, 1, 5000.00),

-- Transaksi 2: 1 OBH Combi + 1 Hansaplast
(2, 3, 'OBH Combi Batuk Berdahak 100ml', 21500.00, 1, 21500.00),
(2, 9, 'Hansaplast Plester Kain Roll', 11000.00, 1, 11000.00),

-- Transaksi 3: 1 Enervon-C + 1 Betadine
(3, 7, 'Enervon-C 30 Tablet', 46000.00, 1, 46000.00),
(3, 8, 'Betadine Antiseptic Solution 60ml', 36000.00, 1, 36000.00),

-- Transaksi 4: 2 Amoxicillin + 1 Antasida
(4, 5, 'Amoxicillin 500mg Kimia Farma', 10000.00, 2, 20000.00),
(4, 4, 'Antasida Doen Tablet Kunyah', 4500.00, 1, 4500.00);
