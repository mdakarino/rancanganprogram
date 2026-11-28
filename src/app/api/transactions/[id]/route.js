// ==============================================================================
// FILE: src/app/api/transactions/[id]/route.js
// DESKRIPSI: Endpoint Detail Faktur Transaksi (JavaScript Murni & SQL)
// ==============================================================================

import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(request, { params }) {
  try {
    const { id } = await params;

    const isNumeric = /^\d+$/.test(id);
    const whereColumn = isNumeric ? "t.id" : "t.invoice_number";
    const whereValue = isNumeric ? parseInt(id, 10) : id;

    const sql = `
      SELECT 
        t.id,
        t.invoice_number AS "invoiceNumber",
        t.cashier_name AS "cashierName",
        t.customer_name AS "customerName",
        t.is_prescription AS "isPrescription",
        t.doctor_name AS "doctorName",
        t.prescription_number AS "prescriptionNumber",
        t.payment_method AS "paymentMethod",
        t.total_amount::float AS "totalAmount",
        t.paid_amount::float AS "paidAmount",
        t.change_amount::float AS "changeAmount",
        t.notes,
        t.status,
        t.created_at AS "createdAt",
        COALESCE(
          json_agg(
            json_build_object(
              'id', ti.id,
              'medicineId', ti.medicine_id,
              'medicineName', ti.medicine_name,
              'unitPrice', ti.unit_price::float,
              'quantity', ti.quantity,
              'subtotal', ti.subtotal::float,
              'medicine', json_build_object('code', m.code, 'unit', m.unit, 'location', m.location)
            )
          ) FILTER (WHERE ti.id IS NOT NULL), '[]'
        ) AS items
      FROM transactions t
      LEFT JOIN transaction_items ti ON t.id = ti.transaction_id
      LEFT JOIN medicines m ON ti.medicine_id = m.id
      WHERE ${whereColumn} = $1
      GROUP BY t.id;
    `;

    const result = await query(sql, [whereValue]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: `Transaksi dengan identitas "${id}" tidak ditemukan` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Data transaksi berhasil ditemukan",
      data: result.rows[0],
    }, { status: 200 });

  } catch (error) {
    console.error("GET /api/transactions/[id] error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data transaksi",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
