// ==============================================================================
// FILE: src/lib/db.js
// DESKRIPSI: Koneksi Database PostgreSQL Menggunakan JavaScript Murni
// ==============================================================================

import { Pool } from "pg";

/**
 * Connection Pool PostgreSQL
 * Menyediakan koneksi standby yang siap mengeksekusi query SQL kapan saja.
 */
const globalForDb = globalThis;

export const pool =
  globalForDb.pool ??
  new Pool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: parseInt(process.env.DB_PORT || "5432", 10),
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "", // Sesuai Laragon tanpa password
    database: process.env.DB_NAME || "apotek_db",
    max: 20, // Maksimal 20 koneksi bersamaan
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
}

/**
 * Menjalankan query SQL tunggal (Single Query)
 * Contoh: const res = await query("SELECT * FROM medicines WHERE id = $1", [5]);
 */
export async function query(text, params) {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;

  if (process.env.NODE_ENV === "development") {
    console.log(`[SQL Execute] (${duration}ms):`, text.replace(/\s+/g, " ").trim());
  }

  return res;
}

/**
 * Mengambil client khusus untuk transaksi multi-query (BEGIN, COMMIT, ROLLBACK)
 */
export async function getClient() {
  const client = await pool.connect();
  return client;
}
