// ==============================================================================
// FILE: src/app/api/dashboard/route.js
// DESKRIPSI: Endpoint Dashboard & Analitik (JavaScript Murni & SQL Agregasi)
// ==============================================================================

import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);

    const ninetyDaysAhead = new Date(today);
    ninetyDaysAhead.setDate(ninetyDaysAhead.getDate() + 90);

    // 1. Agregasi Pendapatan
    const summarySql = `
      SELECT 
        COALESCE(SUM(CASE WHEN created_at >= $1 AND created_at <= $2 THEN total_amount ELSE 0 END), 0)::float AS "todayRevenue",
        COUNT(CASE WHEN created_at >= $1 AND created_at <= $2 THEN 1 END)::int AS "todayTransactionCount",
        COALESCE(SUM(total_amount), 0)::float AS "totalRevenue",
        COUNT(*)::int AS "totalTransactions"
      FROM transactions;
    `;
    const summaryRes = await query(summarySql, [startOfDay, endOfDay]);
    const summaryData = summaryRes.rows[0];

    // 2. Total Jenis Obat
    const countMedsRes = await query("SELECT COUNT(*)::int AS total FROM medicines;");
    const totalMedicinesCount = countMedsRes.rows[0].total;

    // 3. Obat Stok Menipis
    const lowStockSql = `
      SELECT 
        m.id, m.code, m.name, m.generic_name AS "genericName", m.unit,
        m.purchase_price::float AS "purchasePrice", m.selling_price::float AS "sellingPrice",
        m.stock, m.min_stock AS "minStock", m.expiry_date AS "expiryDate",
        c.name AS category_name
      FROM medicines m
      JOIN categories c ON m.category_id = c.id
      WHERE m.stock <= m.min_stock
      ORDER BY m.stock ASC;
    `;
    const lowStockRes = await query(lowStockSql);

    // 4. Obat Mendekati Expired (< 90 hari)
    const expiringSql = `
      SELECT 
        m.id, m.code, m.name, m.generic_name AS "genericName", m.unit,
        m.purchase_price::float AS "purchasePrice", m.selling_price::float AS "sellingPrice",
        m.stock, m.min_stock AS "minStock", m.expiry_date AS "expiryDate",
        c.name AS category_name
      FROM medicines m
      JOIN categories c ON m.category_id = c.id
      WHERE m.expiry_date <= $1
      ORDER BY m.expiry_date ASC;
    `;
    const expiringRes = await query(expiringSql, [ninetyDaysAhead]);

    // 5. 5 Transaksi Terbaru
    const recentTrxSql = `
      SELECT 
        id, invoice_number AS "invoiceNumber", cashier_name AS "cashierName",
        customer_name AS "customerName", payment_method AS "paymentMethod",
        total_amount::float AS "totalAmount", created_at AS "createdAt"
      FROM transactions
      ORDER BY created_at DESC
      LIMIT 5;
    `;
    const recentTrxRes = await query(recentTrxSql);

    return NextResponse.json({
      success: true,
      message: "Data statistik dashboard apotek berhasil diambil",
      data: {
        summary: {
          todayRevenue: summaryData.todayRevenue,
          todayTransactionCount: summaryData.todayTransactionCount,
          totalRevenue: summaryData.totalRevenue,
          totalTransactions: summaryData.totalTransactions,
          totalMedicinesCount,
          lowStockCount: lowStockRes.rows.length,
          expiringSoonCount: expiringRes.rows.length,
        },
        alerts: {
          lowStock: lowStockRes.rows,
          expiringSoon: expiringRes.rows,
        },
        recentTransactions: recentTrxRes.rows,
      },
    }, { status: 200 });

  } catch (error) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil statistik dashboard",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
