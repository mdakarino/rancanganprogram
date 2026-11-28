// ==============================================================================
// FILE: backend/utils/helpers.js
// DESKRIPSI: Fungsi Bantu Format Mata Uang & Tanggal (JavaScript Murni)
// ==============================================================================

/**
 * Format angka ke format mata uang Rupiah
 * Contoh: 15000 -> "Rp 15.000"
 */
export function formatRupiah(amount) {
  const num = typeof amount === "number" ? amount : parseFloat(String(amount || 0));
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(isNaN(num) ? 0 : num);
}

/**
 * Format tanggal ke teks Indonesia yang mudah dibaca
 * Contoh: "2026-11-25" -> "25 Nov 2026"
 */
export function formatDateIndo(date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
  }).format(new Date(date));
}

/**
 * Format tanggal dan jam untuk struk kasir
 * Contoh: "25 Nov 2026, 14.30"
 */
export function formatDateTimeIndo(date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

/**
 * Menghitung selisih sisa hari menuju tanggal kedaluwarsa obat
 */
export function getDaysUntilExpiry(expiryDate) {
  const target = new Date(expiryDate).getTime();
  const today = new Date().getTime();
  const diffTime = target - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}
