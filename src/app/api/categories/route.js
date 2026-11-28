// ==============================================================================
// FILE: src/app/api/categories/route.js
// DESKRIPSI: Endpoint Kategori Obat (JavaScript Murni & SQL)
// ==============================================================================

import { NextResponse } from "next/server";
import { query } from "@/lib/db";

/**
 * GET /api/categories
 * Mengambil daftar kategori beserta jumlah obat di dalamnya
 */
export async function GET() {
  try {
    const sql = `
      SELECT 
        c.id, 
        c.name, 
        c.description, 
        c.created_at, 
        c.updated_at,
        COUNT(m.id)::int AS medicine_count 
      FROM categories c
      LEFT JOIN medicines m ON c.id = m.category_id
      GROUP BY c.id, c.name, c.description, c.created_at, c.updated_at
      ORDER BY c.name ASC;
    `;

    const result = await query(sql);

    const categories = result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      _count: { medicines: row.medicine_count },
    }));

    return NextResponse.json({
      success: true,
      message: "Berhasil mengambil data kategori",
      data: categories,
    }, { status: 200 });

  } catch (error) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data kategori",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/categories
 * Menambahkan kategori obat baru
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { name, description } = body;

    if (!name || typeof name !== "string" || name.trim() === "") {
      return NextResponse.json(
        { success: false, message: "Nama kategori wajib diisi" },
        { status: 400 }
      );
    }

    const cleanName = name.trim();

    // Cek duplikasi nama kategori
    const checkSql = "SELECT id FROM categories WHERE LOWER(name) = LOWER($1)";
    const checkResult = await query(checkSql, [cleanName]);

    if (checkResult.rows.length > 0) {
      return NextResponse.json(
        { success: false, message: `Kategori "${cleanName}" sudah terdaftar` },
        { status: 409 }
      );
    }

    // Insert kategori baru
    const insertSql = `
      INSERT INTO categories (name, description, created_at, updated_at) 
      VALUES ($1, $2, NOW(), NOW()) 
      RETURNING *;
    `;
    const insertResult = await query(insertSql, [cleanName, description?.trim() || null]);

    return NextResponse.json(
      {
        success: true,
        message: "Kategori baru berhasil ditambahkan",
        data: insertResult.rows[0],
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan kategori baru",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
