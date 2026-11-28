// ==============================================================================
// FILE: src/app/api/transactions/route.js
// DESKRIPSI: Endpoint Checkout Kasir (JavaScript Murni & SQL Transaction)
// ==============================================================================

import { NextResponse } from "next/server";
import { query, getClient } from "@/lib/db";

async function generateInvoiceNumber(client) {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  const datePrefix = `INV-${year}${month}${day}-`;

  const startOfDay = new Date(year, today.getMonth(), today.getDate(), 0, 0, 0);
  const endOfDay = new Date(year, today.getMonth(), today.getDate(), 23, 59, 59);

  const countSql = `
    SELECT COUNT(*)::int AS count 
    FROM transactions 
    WHERE created_at >= $1 AND created_at <= $2;
  `;
  const countResult = await client.query(countSql, [startOfDay, endOfDay]);
  const countToday = countResult.rows[0].count;

  return `${datePrefix}${String(countToday + 1).padStart(4, "0")}`;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const limit = parseInt(searchParams.get("limit") || "50", 10);

    const conditions = [];
    const values = [];
    let paramIndex = 1;

    if (search) {
      conditions.push(
        `(t.invoice_number ILIKE $${paramIndex} OR t.customer_name ILIKE $${paramIndex} OR t.doctor_name ILIKE $${paramIndex})`
      );
      values.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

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
              'medicine', json_build_object('code', m.code, 'unit', m.unit)
            )
          ) FILTER (WHERE ti.id IS NOT NULL), '[]'
        ) AS items
      FROM transactions t
      LEFT JOIN transaction_items ti ON t.id = ti.transaction_id
      LEFT JOIN medicines m ON ti.medicine_id = m.id
      ${whereClause}
      GROUP BY t.id
      ORDER BY t.created_at DESC
      LIMIT $${paramIndex};
    `;

    values.push(limit);
    const result = await query(sql, values);

    const totalTransactions = result.rows.length;
    const totalRevenue = result.rows.reduce((acc, curr) => acc + Number(curr.totalAmount), 0);

    return NextResponse.json({
      success: true,
      message: "Riwayat transaksi berhasil diambil",
      totalTransactions,
      totalRevenue,
      data: result.rows,
    }, { status: 200 });

  } catch (error) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil riwayat transaksi",
        error: error.message || "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const client = await getClient();

  try {
    const body = await request.json();
    const {
      customerName = "Pelanggan Umum",
      cashierName = "Kasir Apotek",
      paymentMethod = "CASH",
      paidAmount,
      isPrescription = false,
      doctorName,
      prescriptionNumber,
      notes,
      items,
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Keranjang belanja tidak boleh kosong" },
        { status: 400 }
      );
    }

    const numPaid = Number(paidAmount);
    if (isNaN(numPaid) || numPaid < 0) {
      return NextResponse.json(
        { success: false, message: "Nominal uang yang dibayarkan harus berupa angka positif" },
        { status: 400 }
      );
    }

    // MULAI TRANSAKSI SQL
    await client.query("BEGIN");

    let calculatedTotal = 0;
    const preparedItems = [];
    const now = new Date();

    for (const item of items) {
      const medicineId = Number(item.medicineId);
      const qty = Number(item.quantity);

      if (!medicineId || qty <= 0 || !Number.isInteger(qty)) {
        throw new Error("ID obat dan kuantitas harus berupa bilangan bulat positif (> 0)");
      }

      // Kunci baris obat (Row Locking)
      const medSql = `
        SELECT id, code, name, selling_price::float AS "sellingPrice", stock, unit, expiry_date 
        FROM medicines 
        WHERE id = $1 
        FOR UPDATE;
      `;
      const medRes = await client.query(medSql, [medicineId]);

      if (medRes.rows.length === 0) {
        throw new Error(`Obat #${medicineId} tidak ditemukan`);
      }

      const med = medRes.rows[0];

      if (new Date(med.expiry_date) < now) {
        throw new Error(`Obat "${med.name}" sudah kedaluwarsa dan tidak boleh dijual!`);
      }

      if (med.stock < qty) {
        throw new Error(
          `Stok "${med.name}" tidak mencukupi! Tersedia: ${med.stock} ${med.unit}, Diminta: ${qty} ${med.unit}`
        );
      }

      const subtotal = med.sellingPrice * qty;
      calculatedTotal += subtotal;

      // Potong stok
      await client.query(
        "UPDATE medicines SET stock = stock - $1, updated_at = NOW() WHERE id = $2;",
        [qty, medicineId]
      );

      preparedItems.push({
        medicineId: med.id,
        medicineName: med.name,
        unitPrice: med.sellingPrice,
        quantity: qty,
        subtotal,
      });
    }

    if (numPaid < calculatedTotal) {
      throw new Error(
        `Uang bayar (Rp ${numPaid.toLocaleString("id-ID")}) kurang dari total tagihan (Rp ${calculatedTotal.toLocaleString("id-ID")})`
      );
    }

    const changeAmount = numPaid - calculatedTotal;
    const invoiceNumber = await generateInvoiceNumber(client);

    // Insert Header Transaksi
    const insertTrxSql = `
      INSERT INTO transactions (
        invoice_number, cashier_name, customer_name,
        is_prescription, doctor_name, prescription_number,
        payment_method, total_amount, paid_amount, change_amount,
        notes, status, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'COMPLETED', NOW(), NOW()
      )
      RETURNING *;
    `;
    const trxRes = await client.query(insertTrxSql, [
      invoiceNumber,
      String(cashierName).trim(),
      String(customerName).trim(),
      Boolean(isPrescription),
      isPrescription && doctorName ? String(doctorName).trim() : null,
      isPrescription && prescriptionNumber ? String(prescriptionNumber).trim() : null,
      String(paymentMethod).toUpperCase(),
      calculatedTotal,
      numPaid,
      changeAmount,
      notes ? String(notes).trim() : null,
    ]);
    const newTransaction = trxRes.rows[0];

    // Insert Item Transaksi
    const savedItems = [];
    for (const item of preparedItems) {
      const insertItemSql = `
        INSERT INTO transaction_items (
          transaction_id, medicine_id, medicine_name, unit_price, quantity, subtotal
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *;
      `;
      const itemRes = await client.query(insertItemSql, [
        newTransaction.id,
        item.medicineId,
        item.medicineName,
        item.unitPrice,
        item.quantity,
        item.subtotal,
      ]);
      savedItems.push(itemRes.rows[0]);
    }

    // SIMPAN PERMANEN
    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        message: "Transaksi penjualan berhasil diproses (COMMIT)",
        data: {
          id: newTransaction.id,
          invoiceNumber: newTransaction.invoice_number,
          totalAmount: Number(newTransaction.total_amount),
          paidAmount: Number(newTransaction.paid_amount),
          changeAmount: Number(newTransaction.change_amount),
          cashierName: newTransaction.cashier_name,
          customerName: newTransaction.customer_name,
          paymentMethod: newTransaction.payment_method,
          createdAt: newTransaction.created_at,
          items: savedItems,
        },
      },
      { status: 201 }
    );

  } catch (error) {
    // BATALKAN JIKA ADA ERROR
    await client.query("ROLLBACK");
    console.error("POST /api/transactions ROLLBACK error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Gagal memproses transaksi kasir",
      },
      { status: 400 }
    );
  } finally {
    client.release();
  }
}
