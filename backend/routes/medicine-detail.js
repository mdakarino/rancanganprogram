// ==============================================================================
// FILE: backend/routes/medicine-detail.js
// DESKRIPSI: Endpoint Detail, Edit/Stock Opname, dan Hapus Obat (JavaScript & SQL)
// ==============================================================================

import { NextResponse } from "next/server";
import { query } from "@/lib/db";

/**
 * GET: Mengambil detail obat berdasarkan ID
 */
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const medicineId = parseInt(id, 10);

    if (isNaN(medicineId)) {
      return NextResponse.json({ success: false, message: "ID obat tidak valid" }, { status: 400 });
    }

    const medSql = `
      SELECT 
        m.id, m.code, m.name, m.generic_name AS "genericName", m.category_id AS "categoryId",
        m.unit, m.purchase_price::float AS "purchasePrice", m.selling_price::float AS "sellingPrice",
        m.stock, m.min_stock AS "minStock", m.expiry_date AS "expiryDate",
        m.prescription_required AS "prescriptionRequired", m.location,
        c.id AS cat_id, c.name AS cat_name
      FROM medicines m
      JOIN categories c ON m.category_id = c.id
      WHERE m.id = $1;
    `;
    const result = await query(medSql, [medicineId]);

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, message: "Obat tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Detail obat berhasil diambil",
      data: result.rows[0],
    }, { status: 200 });

  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

/**
 * PUT: Update data obat / penyesuaian stok
 */
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const medicineId = parseInt(id, 10);

    const body = await request.json();
    const {
      code, name, genericName, categoryId, unit,
      purchasePrice, sellingPrice, stock, minStock,
      expiryDate, prescriptionRequired, location
    } = body;

    const existing = await query("SELECT * FROM medicines WHERE id = $1", [medicineId]);
    if (existing.rows.length === 0) {
      return NextResponse.json({ success: false, message: "Obat tidak ditemukan" }, { status: 404 });
    }

    const current = existing.rows[0];

    const updateSql = `
      UPDATE medicines SET
        code = $1, name = $2, generic_name = $3, category_id = $4, unit = $5,
        purchase_price = $6, selling_price = $7, stock = $8, min_stock = $9,
        expiry_date = $10, prescription_required = $11, location = $12,
        updated_at = NOW()
      WHERE id = $13
      RETURNING *;
    `;

    const values = [
      code ? code.trim().toUpperCase() : current.code,
      name ? name.trim() : current.name,
      genericName !== undefined ? (genericName ? genericName.trim() : null) : current.generic_name,
      categoryId !== undefined ? Number(categoryId) : current.category_id,
      unit ? unit.trim() : current.unit,
      purchasePrice !== undefined ? Number(purchasePrice) : Number(current.purchase_price),
      sellingPrice !== undefined ? Number(sellingPrice) : Number(current.selling_price),
      stock !== undefined ? Number(stock) : current.stock,
      minStock !== undefined ? Number(minStock) : current.min_stock,
      expiryDate ? new Date(expiryDate) : current.expiry_date,
      prescriptionRequired !== undefined ? Boolean(prescriptionRequired) : current.prescription_required,
      location !== undefined ? (location ? location.trim() : null) : current.location,
      medicineId,
    ];

    const updateResult = await query(updateSql, values);

    return NextResponse.json({
      success: true,
      message: "Data obat berhasil diperbarui",
      data: updateResult.rows[0],
    }, { status: 200 });

  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

/**
 * DELETE: Hapus obat dengan pengecekan integritas relasional keuangan
 */
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const medicineId = parseInt(id, 10);

    // Cek apakah obat sudah ada di riwayat transaksi
    const check = await query("SELECT COUNT(*)::int AS count FROM transaction_items WHERE medicine_id = $1", [medicineId]);
    if (check.rows[0].count > 0) {
      return NextResponse.json({
        success: false,
        message: `Obat tidak boleh dihapus karena sudah tercatat dalam ${check.rows[0].count} riwayat transaksi penjualan.`,
      }, { status: 400 });
    }

    await query("DELETE FROM medicines WHERE id = $1", [medicineId]);
    return NextResponse.json({ success: true, message: "Obat berhasil dihapus" }, { status: 200 });

  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
