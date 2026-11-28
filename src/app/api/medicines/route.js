// ==============================================================================
// FILE: src/app/api/medicines/route.js
// DESKRIPSI: Endpoint Katalog Obat (JavaScript Murni & Dynamic SQL)
// ==============================================================================

import { NextResponse } from "next/server";
import { query } from "@/lib/db";

/**
 * GET /api/medicines
 * Mengambil daftar obat dengan filter search, kategori, stok tipis, dan expired
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const categoryId = searchParams.get("categoryId");
    const lowStock = searchParams.get("lowStock") === "true";
    const expiringSoon = searchParams.get("expiringSoon") === "true";
    const prescription = searchParams.get("prescription");

    const conditions = [];
    const values = [];
    let paramIndex = 1;

    // Filter teks pencarian
    if (search) {
      conditions.push(
        `(m.name ILIKE $${paramIndex} OR m.code ILIKE $${paramIndex} OR m.generic_name ILIKE $${paramIndex})`
      );
      values.push(`%${search}%`);
      paramIndex++;
    }

    // Filter kategori
    if (categoryId) {
      conditions.push(`m.category_id = $${paramIndex}`);
      values.push(parseInt(categoryId, 10));
      paramIndex++;
    }

    // Filter resep dokter
    if (prescription !== null && prescription !== undefined) {
      conditions.push(`m.prescription_required = $${paramIndex}`);
      values.push(prescription === "true");
      paramIndex++;
    }

    // Filter stok menipis
    if (lowStock) {
      conditions.push(`m.stock <= m.min_stock`);
    }

    // Filter obat mendekati kedaluwarsa (< 90 hari)
    if (expiringSoon) {
      const ninetyDaysFromNow = new Date();
      ninetyDaysFromNow.setDate(ninetyDaysFromNow.getDate() + 90);
      conditions.push(`m.expiry_date <= $${paramIndex}`);
      values.push(ninetyDaysFromNow);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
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
      ${whereClause}
      ORDER BY m.name ASC;
    `;

    const result = await query(sql, values);

    const medicines = result.rows.map((r) => ({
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
      category: {
        id: r.cat_id,
        name: r.cat_name,
      },
    }));

    return NextResponse.json({
      success: true,
      message: "Berhasil mengambil data obat",
      total: medicines.length,
      data: medicines,
    }, { status: 200 });

  } catch (error) {
    console.error("GET /api/medicines error:", error);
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
 * POST /api/medicines
 * Menambahkan data obat baru ke sistem
 */
export async function POST(request) {
  try {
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

    if (
      !code ||
      !name ||
      !categoryId ||
      !unit ||
      purchasePrice === undefined ||
      sellingPrice === undefined ||
      !expiryDate
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Harap isi semua field wajib: Kode, Nama, Kategori, Satuan, Harga Beli, Harga Jual, dan Tanggal Kedaluwarsa",
        },
        { status: 400 }
      );
    }

    const normalizedCode = String(code).trim().toUpperCase();

    // Cek kode unik
    const checkSql = "SELECT id, name FROM medicines WHERE code = $1";
    const checkResult = await query(checkSql, [normalizedCode]);

    if (checkResult.rows.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Kode obat "${normalizedCode}" sudah digunakan oleh: "${checkResult.rows[0].name}"`,
        },
        { status: 409 }
      );
    }

    const numPurchase = Number(purchasePrice);
    const numSelling = Number(sellingPrice);
    const numStock = Number(stock ?? 0);
    const numMinStock = Number(minStock ?? 5);

    if (numPurchase < 0 || numSelling < 0 || numStock < 0 || numMinStock < 0) {
      return NextResponse.json(
        { success: false, message: "Harga dan jumlah stok tidak boleh bernilai negatif" },
        { status: 400 }
      );
    }

    const expDate = new Date(expiryDate);
    if (isNaN(expDate.getTime())) {
      return NextResponse.json(
        { success: false, message: "Format tanggal kedaluwarsa tidak valid (gunakan format YYYY-MM-DD)" },
        { status: 400 }
      );
    }

    // Insert ke tabel medicines
    const insertSql = `
      INSERT INTO medicines (
        code, name, generic_name, category_id, unit,
        purchase_price, selling_price, stock, min_stock,
        expiry_date, prescription_required, location,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12,
        NOW(), NOW()
      )
      RETURNING *;
    `;

    const insertValues = [
      normalizedCode,
      String(name).trim(),
      genericName ? String(genericName).trim() : null,
      Number(categoryId),
      String(unit).trim(),
      numPurchase,
      numSelling,
      numStock,
      numMinStock,
      expDate,
      Boolean(prescriptionRequired),
      location ? String(location).trim() : null,
    ];

    const insertResult = await query(insertSql, insertValues);

    return NextResponse.json(
      {
        success: true,
        message: "Data obat berhasil ditambahkan",
        data: insertResult.rows[0],
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("POST /api/medicines error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menambahkan data obat baru",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
