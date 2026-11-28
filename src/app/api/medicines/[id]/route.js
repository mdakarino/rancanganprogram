// ==============================================================================
// FILE: src/app/api/medicines/[id]/route.js
// DESKRIPSI: Endpoint Detail, Edit, & Delete Obat (JavaScript Murni & SQL)
// ==============================================================================

import { NextResponse } from "next/server";
import { query } from "@/lib/db";

/**
 * GET /api/medicines/[id]
 */
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const medicineId = parseInt(id, 10);

    if (isNaN(medicineId)) {
      return NextResponse.json(
        { success: false, message: "ID obat harus berupa angka yang valid" },
        { status: 400 }
      );
    }

    const medSql = `
      SELECT 
        m.id,
        m.code,
        m.name,
        m.generic_name AS "genericName",
        m.category_id AS "categoryId",
        m.unit,
        m.purchase_price::float AS "purchasePrice",
        m.selling_price::float AS "sellingPrice",
        m.stock,
        m.min_stock AS "minStock",
        m.expiry_date AS "expiryDate",
        m.prescription_required AS "prescriptionRequired",
        m.location,
        m.created_at AS "createdAt",
        m.updated_at AS "updatedAt",
        c.id AS cat_id,
        c.name AS cat_name
      FROM medicines m
      JOIN categories c ON m.category_id = c.id
      WHERE m.id = $1;
    `;
    const medResult = await query(medSql, [medicineId]);

    if (medResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: `Obat dengan ID #${medicineId} tidak ditemukan` },
        { status: 404 }
      );
    }

    // 10 riwayat transaksi terakhir obat ini
    const historySql = `
      SELECT 
        ti.id,
        ti.transaction_id AS "transactionId",
        ti.unit_price::float AS "unitPrice",
        ti.quantity,
        ti.subtotal::float,
        t.invoice_number AS "invoiceNumber",
        t.created_at AS "createdAt",
        t.customer_name AS "customerName"
      FROM transaction_items ti
      JOIN transactions t ON ti.transaction_id = t.id
      WHERE ti.medicine_id = $1
      ORDER BY ti.id DESC
      LIMIT 10;
    `;
    const historyResult = await query(historySql, [medicineId]);

    const r = medResult.rows[0];
    const medicine = {
      id: r.id,
      code: r.code,
      name: r.name,
      genericName: r.genericName,
      categoryId: r.categoryId,
      unit: r.unit,
      purchasePrice: r.purchasePrice,
      sellingPrice: r.sellingPrice,
      stock: r.stock,
      minStock: r.minStock,
      expiryDate: r.expiryDate,
      prescriptionRequired: r.prescriptionRequired,
      location: r.location,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      category: { id: r.cat_id, name: r.cat_name },
      transactionItems: historyResult.rows.map((h) => ({
        id: h.id,
        unitPrice: h.unitPrice,
        quantity: h.quantity,
        subtotal: h.subtotal,
        transaction: {
          invoiceNumber: h.invoiceNumber,
          createdAt: h.createdAt,
          customerName: h.customerName,
        },
      })),
    };

    return NextResponse.json({
      success: true,
      message: "Detail obat berhasil diambil",
      data: medicine,
    }, { status: 200 });

  } catch (error) {
    console.error("GET /api/medicines/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data obat",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/medicines/[id]
 */
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const medicineId = parseInt(id, 10);

    if (isNaN(medicineId)) {
      return NextResponse.json(
        { success: false, message: "ID obat harus berupa angka yang valid" },
        { status: 400 }
      );
    }

    const existingResult = await query("SELECT * FROM medicines WHERE id = $1", [medicineId]);
    if (existingResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: `Obat dengan ID #${medicineId} tidak ditemukan` },
        { status: 404 }
      );
    }

    const existing = existingResult.rows[0];
    const body = await request.json();
    const {
      code,
      name,
      genericName,
      categoryId,
      unit,
      purchasePrice,
      sellingPrice,
      stock,
      minStock,
      expiryDate,
      prescriptionRequired,
      location,
    } = body;

    // Cek duplikasi kode obat
    if (code && code.trim().toUpperCase() !== existing.code) {
      const checkCode = await query("SELECT id, name FROM medicines WHERE code = $1 AND id != $2", [
        code.trim().toUpperCase(),
        medicineId,
      ]);
      if (checkCode.rows.length > 0) {
        return NextResponse.json(
          { success: false, message: `Kode obat "${code}" sudah digunakan oleh obat lain` },
          { status: 409 }
        );
      }
    }

    const finalCode = code ? code.trim().toUpperCase() : existing.code;
    const finalName = name ? name.trim() : existing.name;
    const finalGeneric = genericName !== undefined ? (genericName ? genericName.trim() : null) : existing.generic_name;
    const finalCategoryId = categoryId !== undefined ? Number(categoryId) : existing.category_id;
    const finalUnit = unit ? unit.trim() : existing.unit;
    const finalPurchase = purchasePrice !== undefined ? Number(purchasePrice) : Number(existing.purchase_price);
    const finalSelling = sellingPrice !== undefined ? Number(sellingPrice) : Number(existing.selling_price);
    const finalStock = stock !== undefined ? Number(stock) : existing.stock;
    const finalMinStock = minStock !== undefined ? Number(minStock) : existing.min_stock;
    const finalExpiry = expiryDate ? new Date(expiryDate) : existing.expiry_date;
    const finalPrescription = prescriptionRequired !== undefined ? Boolean(prescriptionRequired) : existing.prescription_required;
    const finalLocation = location !== undefined ? (location ? location.trim() : null) : existing.location;

    const updateSql = `
      UPDATE medicines SET
        code = $1,
        name = $2,
        generic_name = $3,
        category_id = $4,
        unit = $5,
        purchase_price = $6,
        selling_price = $7,
        stock = $8,
        min_stock = $9,
        expiry_date = $10,
        prescription_required = $11,
        location = $12,
        updated_at = NOW()
      WHERE id = $13
      RETURNING *;
    `;

    const updateValues = [
      finalCode,
      finalName,
      finalGeneric,
      finalCategoryId,
      finalUnit,
      finalPurchase,
      finalSelling,
      finalStock,
      finalMinStock,
      finalExpiry,
      finalPrescription,
      finalLocation,
      medicineId,
    ];

    const updateResult = await query(updateSql, updateValues);

    return NextResponse.json({
      success: true,
      message: "Data obat berhasil diperbarui",
      data: updateResult.rows[0],
    }, { status: 200 });

  } catch (error) {
    console.error("PUT /api/medicines/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal memperbarui data obat",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/medicines/[id]
 */
export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const medicineId = parseInt(id, 10);

    if (isNaN(medicineId)) {
      return NextResponse.json(
        { success: false, message: "ID obat harus berupa angka yang valid" },
        { status: 400 }
      );
    }

    // Cek apakah obat sudah pernah ada di transaksi
    const checkSql = "SELECT COUNT(*)::int AS count FROM transaction_items WHERE medicine_id = $1";
    const checkResult = await query(checkSql, [medicineId]);
    const usageCount = checkResult.rows[0].count;

    if (usageCount > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Obat tidak dapat dihapus karena sudah tercatat dalam ${usageCount} riwayat transaksi penjualan. Untuk menonaktifkannya, ubah stok menjadi 0.`,
        },
        { status: 400 }
      );
    }

    await query("DELETE FROM medicines WHERE id = $1", [medicineId]);

    return NextResponse.json({
      success: true,
      message: "Obat berhasil dihapus dari katalog",
    }, { status: 200 });

  } catch (error) {
    console.error("DELETE /api/medicines/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus data obat",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
