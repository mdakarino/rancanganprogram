// ==============================================================================
// FILE: backend/database/seed.js
// DESKRIPSI: SCRIPT SEED DATA MENGGUNAKAN JAVASCRIPT & SQL MURNI (NODE-POSTGRES)
// CARA MENJALANKAN: node backend/database/seed.js ATAU npm run db:seed
// ==============================================================================

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Konfigurasi koneksi langsung ke PostgreSQL Laragon
const pool = new Pool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'apotek_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

async function runSeed() {
  console.log('🌱 Menghubungkan ke PostgreSQL (apotek_db) di Laragon...');
  const client = await pool.connect();

  try {
    console.log('📄 Membaca file SQL backend/database/seed.sql...');
    const sqlPath = path.join(__dirname, 'seed.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    console.log('⚡ Menjalankan query SQL murni untuk mengisi data awal...');
    await client.query(sqlContent);

    console.log('✅ Seeding berhasil!');
    console.log('📊 Data kategori, obat-obatan, dan transaksi sampel telah siap digunakan.');
  } catch (error) {
    console.error('❌ Gagal melakukan seeding database:', error.message);
    console.error('Pastikan PostgreSQL di Laragon sudah dinyalakan!');
  } finally {
    client.release();
    await pool.end();
  }
}

runSeed();
