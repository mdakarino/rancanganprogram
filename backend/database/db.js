// ==============================================================================
// FILE: backend/database/db.js
// DESKRIPSI: Koneksi Database PostgreSQL Menggunakan JavaScript Murni (node-postgres)
// ==============================================================================

import { Pool } from "pg";

/**
 * Inisialisasi Connection Pool
 * Mengatur parameter host, port, user, password, dan nama database.
 */
export const pool = new Pool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "", // Laragon tanpa password
  database: process.env.DB_NAME || "apotek_db",
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

/**
 * Helper untuk mengeksekusi query SQL tunggal
 * @param {string} text - Query SQL (misal: "SELECT * FROM medicines WHERE id = $1")
 * @param {Array} params - Nilai parameter untuk $1, $2, dst.
 */
export async function query(text, params) {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  console.log(`[SQL Execute] (${duration}ms):`, text.replace(/\s+/g, " ").trim());
  return res;
}

/**
 * Helper untuk mengambil client khusus sesi transaksi (BEGIN, COMMIT, ROLLBACK)
 */
export async function getClient() {
  return await pool.connect();
}
