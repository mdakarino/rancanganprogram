"use client";

import React, { useState, useEffect } from "react";
import {
  ShoppingCart,
  Package,
  Receipt,
  LayoutDashboard,
  BookOpen,
  Plus,
  Trash2,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Printer,
  RefreshCw,
  PlusCircle,
  Pencil,
  X,
  CreditCard,
  Banknote,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { formatRupiah, formatDateIndo, formatDateTimeIndo, getDaysUntilExpiry } from "@/lib/utils";

export default function PosApotekApp() {
  // Navigasi Tab
  const [activeTab, setActiveTab] = useState("pos");

  // State Data Global (JavaScript Murni tanpa Interface)
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);

  // State Kasir (POS)
  const [posSearch, setPosSearch] = useState("");
  const [posCategory, setPosCategory] = useState("");
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState("Pelanggan Umum");
  const [cashierName, setCashierName] = useState("Kasir 1");
  const [isPrescription, setIsPrescription] = useState(false);
  const [doctorName, setDoctorName] = useState("");
  const [prescriptionNumber, setPrescriptionNumber] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paidAmount, setPaidAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [completedTransaction, setCompletedTransaction] = useState(null);

  // State Manajemen Obat
  const [medSearch, setMedSearch] = useState("");
  const [medCategoryFilter, setMedCategoryFilter] = useState("");
  const [medFilterLowStock, setMedFilterLowStock] = useState(false);
  const [medFilterExpiring, setMedFilterExpiring] = useState(false);
  const [isMedicineModalOpen, setIsMedicineModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [medFormData, setMedFormData] = useState({
    code: "",
    name: "",
    genericName: "",
    categoryId: "",
    unit: "Strip",
    purchasePrice: "",
    sellingPrice: "",
    stock: "0",
    minStock: "10",
    expiryDate: "",
    prescriptionRequired: false,
    location: "",
  });

  // State View Detail Riwayat
  const [selectedTransactionDetail, setSelectedTransactionDetail] = useState(null);

  // Auto-clear notifikasi
  const notify = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // 1. Fetching Data dari Backend SQL
  const fetchMedicines = async () => {
    try {
      const res = await fetch("/api/medicines");
      const json = await res.json();
      if (json.success) setMedicines(json.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories");
      const json = await res.json();
      if (json.success) setCategories(json.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTransactions = async () => {
    try {
      const res = await fetch("/api/transactions");
      const json = await res.json();
      if (json.success) setTransactions(json.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDashboard = async () => {
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (json.success) setDashboard(json.data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    await Promise.all([fetchMedicines(), fetchCategories(), fetchTransactions(), fetchDashboard()]);
    setLoading(false);
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // 2. Logic Kasir (POS)
  const addToCart = (med) => {
    if (med.stock <= 0) {
      notify(`Stok obat ${med.name} habis!`, "error");
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.medicine.id === med.id);
      if (existing) {
        if (existing.quantity >= med.stock) {
          notify(`Jumlah tidak boleh melebihi stok yang tersedia (${med.stock})`, "error");
          return prev;
        }
        return prev.map((item) =>
          item.medicine.id === med.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { medicine: med, quantity: 1 }];
    });
  };

  const updateCartQty = (medicineId, qty) => {
    const med = medicines.find((m) => m.id === medicineId);
    if (!med) return;

    if (qty <= 0) {
      removeFromCart(medicineId);
      return;
    }

    if (qty > med.stock) {
      notify(`Maksimal stok tersedia: ${med.stock}`, "error");
      return;
    }

    setCart((prev) =>
      prev.map((item) => (item.medicine.id === medicineId ? { ...item, quantity: qty } : item))
    );
  };

  const removeFromCart = (medicineId) => {
    setCart((prev) => prev.filter((item) => item.medicine.id !== medicineId));
  };

  const cartTotal = cart.reduce(
    (sum, item) => sum + item.medicine.sellingPrice * item.quantity,
    0
  );

  const numPaidAmount = parseFloat(paidAmount || "0");
  const changeAmount = Math.max(0, numPaidAmount - cartTotal);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      notify("Keranjang belanja masih kosong!", "error");
      return;
    }

    if (numPaidAmount < cartTotal) {
      notify(
        `Pembayaran kurang! Total: ${formatRupiah(cartTotal)}, Dibayar: ${formatRupiah(
          numPaidAmount
        )}`,
        "error"
      );
      return;
    }

    setSubmittingCheckout(true);
    try {
      const payload = {
        customerName: customerName || "Pelanggan Umum",
        cashierName: cashierName || "Kasir Apotek",
        paymentMethod,
        paidAmount: numPaidAmount,
        isPrescription,
        doctorName: isPrescription ? doctorName : undefined,
        prescriptionNumber: isPrescription ? prescriptionNumber : undefined,
        notes,
        items: cart.map((item) => ({
          medicineId: item.medicine.id,
          quantity: item.quantity,
        })),
      };

      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal memproses transaksi");
      }

      notify("Transaksi berhasil disimpan! Stok telah terpotong otomatis di PostgreSQL.", "success");
      setCompletedTransaction(json.data);
      setCart([]);
      setPaidAmount("");
      setNotes("");
      if (!isPrescription) {
        setCustomerName("Pelanggan Umum");
      }
      fetchMedicines();
      fetchTransactions();
      fetchDashboard();
    } catch (err) {
      notify(err.message || "Terjadi kesalahan saat checkout", "error");
    } finally {
      setSubmittingCheckout(false);
    }
  };

  // 3. Logic Obat (CRUD)
  const openAddMedicineModal = () => {
    setEditingMedicine(null);
    setMedFormData({
      code: `OBT-${Math.floor(100 + Math.random() * 900)}`,
      name: "",
      genericName: "",
      categoryId: categories.length > 0 ? String(categories[0].id) : "",
      unit: "Strip",
      purchasePrice: "",
      sellingPrice: "",
      stock: "20",
      minStock: "5",
      expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      prescriptionRequired: false,
      location: "Rak A-01",
    });
    setIsMedicineModalOpen(true);
  };

  const openEditMedicineModal = (med) => {
    setEditingMedicine(med);
    setMedFormData({
      code: med.code,
      name: med.name,
      genericName: med.genericName || "",
      categoryId: String(med.categoryId),
      unit: med.unit,
      purchasePrice: String(med.purchasePrice),
      sellingPrice: String(med.sellingPrice),
      stock: String(med.stock),
      minStock: String(med.minStock),
      expiryDate: new Date(med.expiryDate).toISOString().split("T")[0],
      prescriptionRequired: med.prescriptionRequired,
      location: med.location || "",
    });
    setIsMedicineModalOpen(true);
  };

  const handleSaveMedicine = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        code: medFormData.code,
        name: medFormData.name,
        genericName: medFormData.genericName,
        categoryId: parseInt(medFormData.categoryId, 10),
        unit: medFormData.unit,
        purchasePrice: parseFloat(medFormData.purchasePrice),
        sellingPrice: parseFloat(medFormData.sellingPrice),
        stock: parseInt(medFormData.stock, 10),
        minStock: parseInt(medFormData.minStock, 10),
        expiryDate: medFormData.expiryDate,
        prescriptionRequired: medFormData.prescriptionRequired,
        location: medFormData.location,
      };

      const url = editingMedicine ? `/api/medicines/${editingMedicine.id}` : "/api/medicines";
      const method = editingMedicine ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menyimpan data obat");
      }

      notify(editingMedicine ? "Obat berhasil diperbarui" : "Obat baru berhasil ditambahkan", "success");
      setIsMedicineModalOpen(false);
      fetchMedicines();
      fetchDashboard();
    } catch (err) {
      notify(err.message || "Gagal menyimpan data", "error");
    }
  };

  const handleDeleteMedicine = async (id, name) => {
    if (!confirm(`Hapus obat "${name}" dari sistem?`)) return;

    try {
      const res = await fetch(`/api/medicines/${id}`, { method: "DELETE" });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Gagal menghapus obat");
      }

      notify("Obat berhasil dihapus", "success");
      fetchMedicines();
      fetchDashboard();
    } catch (err) {
      notify(err.message, "error");
    }
  };

  // Filtered Medicines untuk POS
  const filteredPosMedicines = medicines.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(posSearch.toLowerCase()) ||
      m.code.toLowerCase().includes(posSearch.toLowerCase()) ||
      (m.genericName && m.genericName.toLowerCase().includes(posSearch.toLowerCase()));
    const matchCategory = posCategory ? m.categoryId === parseInt(posCategory, 10) : true;
    return matchSearch && matchCategory;
  });

  // Filtered Medicines untuk Manajemen Obat
  const filteredMedList = medicines.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(medSearch.toLowerCase()) ||
      m.code.toLowerCase().includes(medSearch.toLowerCase()) ||
      (m.genericName && m.genericName.toLowerCase().includes(medSearch.toLowerCase()));
    const matchCat = medCategoryFilter ? m.categoryId === parseInt(medCategoryFilter, 10) : true;
    const matchLowStock = medFilterLowStock ? m.stock <= m.minStock : true;
    const matchExpiring = medFilterExpiring ? getDaysUntilExpiry(m.expiryDate) <= 90 : true;
    return matchSearch && matchCat && matchLowStock && matchExpiring;
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white font-medium flex items-center gap-2 transition-all ${
            notification.type === "success" ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {notification.type === "success" ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
          {notification.message}
        </div>
      )}

      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xl shadow">
                +
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-800 leading-tight">POS Apotek Sehat</h1>
                <p className="text-xs text-slate-500">Sistem Kasir &amp; Backend JavaScript Murni (SQL)</p>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex space-x-1 sm:space-x-2">
              <button
                onClick={() => setActiveTab("pos")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === "pos"
                    ? "bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <ShoppingCart size={18} />
                <span>Kasir (POS)</span>
                {cart.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-xs bg-emerald-600 text-white rounded-full">
                    {cart.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("medicines")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === "medicines"
                    ? "bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Package size={18} />
                <span>Data Obat</span>
              </button>

              <button
                onClick={() => setActiveTab("history")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === "history"
                    ? "bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Receipt size={18} />
                <span>Riwayat Penjualan</span>
              </button>

              <button
                onClick={() => setActiveTab("dashboard")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === "dashboard"
                    ? "bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <LayoutDashboard size={18} />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => setActiveTab("learn")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === "learn"
                    ? "bg-blue-50 text-blue-700 font-semibold border border-blue-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <BookOpen size={18} />
                <span>Belajar SQL Backend</span>
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
            <RefreshCw size={32} className="animate-spin text-emerald-600" />
            <p>Memuat database PostgreSQL apotek...</p>
          </div>
        ) : (
          <>
            {/* TAB 1: KASIR POS */}
            {activeTab === "pos" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 flex flex-col gap-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                      <input
                        type="text"
                        placeholder="Cari nama obat, kode, atau zat aktif..."
                        value={posSearch}
                        onChange={(e) => setPosSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                    <select
                      value={posCategory}
                      onChange={(e) => setPosCategory(e.target.value)}
                      className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">Semua Kategori</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[620px] overflow-y-auto pr-1">
                    {filteredPosMedicines.map((med) => {
                      const daysLeft = getDaysUntilExpiry(med.expiryDate);
                      const isExpired = daysLeft <= 0;
                      const isNearExpiry = daysLeft > 0 && daysLeft <= 90;
                      const isLowStock = med.stock <= med.minStock;

                      return (
                        <div
                          key={med.id}
                          className={`bg-white border rounded-xl p-3.5 flex flex-col justify-between shadow-sm transition hover:border-emerald-500 ${
                            isExpired ? "opacity-60 bg-red-50/40" : ""
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-1 mb-1">
                              <span className="text-xs font-mono font-medium text-slate-500">
                                {med.code}
                              </span>
                              {med.prescriptionRequired && (
                                <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-semibold">
                                  Resep Dokter
                                </span>
                              )}
                            </div>
                            <h3 className="font-semibold text-slate-800 text-sm line-clamp-1">{med.name}</h3>
                            {med.genericName && (
                              <p className="text-xs text-slate-500 italic line-clamp-1">{med.genericName}</p>
                            )}
                            <div className="mt-2 flex items-center justify-between text-xs">
                              <span className="text-emerald-700 font-bold text-sm">
                                {formatRupiah(med.sellingPrice)}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                  med.stock <= 0
                                    ? "bg-rose-100 text-rose-700"
                                    : isLowStock
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                Stok: {med.stock} {med.unit}
                              </span>
                            </div>

                            {isExpired ? (
                              <p className="text-[11px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                                <AlertTriangle size={12} /> Kedaluwarsa!
                              </p>
                            ) : isNearExpiry ? (
                              <p className="text-[11px] text-amber-600 font-medium mt-1 flex items-center gap-1">
                                <Clock size={12} /> Exp {daysLeft} hari lagi
                              </p>
                            ) : null}
                          </div>

                          <button
                            onClick={() => addToCart(med)}
                            disabled={med.stock <= 0 || isExpired}
                            className={`mt-3 w-full py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition ${
                              med.stock <= 0 || isExpired
                                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                            }`}
                          >
                            <Plus size={14} /> Tambah ke Keranjang
                          </button>
                        </div>
                      );
                    })}
                    {filteredPosMedicines.length === 0 && (
                      <div className="col-span-2 py-12 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-300">
                        Tidak ada obat yang cocok dengan pencarian
                      </div>
                    )}
                  </div>
                </div>

                {/* Keranjang Belanja */}
                <div className="lg:col-span-5 flex flex-col gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col h-full">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <ShoppingCart className="text-emerald-600" size={20} />
                        <h2 className="font-bold text-slate-800">Keranjang Belanja</h2>
                      </div>
                      {cart.length > 0 && (
                        <button
                          onClick={() => setCart([])}
                          className="text-xs text-rose-600 hover:underline flex items-center gap-1"
                        >
                          <Trash2 size={13} /> Kosongkan
                        </button>
                      )}
                    </div>

                    <div className="flex-1 my-3 overflow-y-auto max-h-[220px] divide-y divide-slate-100">
                      {cart.length === 0 ? (
                        <div className="py-10 text-center text-slate-400 text-sm">
                          Keranjang masih kosong. Pilih obat di sebelah kiri.
                        </div>
                      ) : (
                        cart.map((item) => (
                          <div key={item.medicine.id} className="py-2 flex items-center justify-between text-sm">
                            <div className="flex-1 pr-2">
                              <p className="font-medium text-slate-800 line-clamp-1">{item.medicine.name}</p>
                              <p className="text-xs text-slate-500">
                                {formatRupiah(item.medicine.sellingPrice)} / {item.medicine.unit}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex items-center border border-slate-300 rounded-md">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.medicine.id, item.quantity - 1)}
                                  className="px-2 py-0.5 text-slate-600 hover:bg-slate-100 font-bold"
                                >
                                  -
                                </button>
                                <span className="px-2 text-xs font-semibold">{item.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.medicine.id, item.quantity + 1)}
                                  className="px-2 py-0.5 text-slate-600 hover:bg-slate-100 font-bold"
                                >
                                  +
                                </button>
                              </div>
                              <span className="font-semibold text-slate-800 text-xs w-20 text-right">
                                {formatRupiah(item.medicine.sellingPrice * item.quantity)}
                              </span>
                              <button
                                onClick={() => removeFromCart(item.medicine.id)}
                                className="text-slate-400 hover:text-rose-600 p-1"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleCheckout} className="border-t border-slate-200 pt-3 flex flex-col gap-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                            Nama Pelanggan
                          </label>
                          <input
                            type="text"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500 outline-none"
                            placeholder="Umum / Nama Pasien"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                            Nama Kasir
                          </label>
                          <input
                            type="text"
                            value={cashierName}
                            onChange={(e) => setCashierName(e.target.value)}
                            className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-emerald-500 outline-none"
                            placeholder="Nama Petugas Kasir"
                          />
                        </div>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={isPrescription}
                            onChange={(e) => setIsPrescription(e.target.checked)}
                            className="rounded text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>Transaksi Menggunakan Resep Dokter</span>
                        </label>

                        {isPrescription && (
                          <div className="mt-2 grid grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                            <div>
                              <label className="block text-[10px] text-slate-500">Nama Dokter</label>
                              <input
                                type="text"
                                value={doctorName}
                                onChange={(e) => setDoctorName(e.target.value)}
                                placeholder="dr. ..."
                                className="w-full text-xs px-2 py-1 border border-slate-300 rounded bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-500">Nomor Resep</label>
                              <input
                                type="text"
                                value={prescriptionNumber}
                                onChange={(e) => setPrescriptionNumber(e.target.value)}
                                placeholder="No. Resep"
                                className="w-full text-xs px-2 py-1 border border-slate-300 rounded bg-white"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Metode Pembayaran
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: "CASH", label: "Tunai", icon: Banknote },
                            { id: "QRIS", label: "QRIS", icon: QrCode },
                            { id: "TRANSFER", label: "Transfer", icon: CreditCard },
                          ].map((m) => {
                            const Icon = m.icon;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setPaymentMethod(m.id)}
                                className={`py-1.5 px-2 rounded-md text-xs font-medium border flex items-center justify-center gap-1.5 transition ${
                                  paymentMethod === m.id
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                                }`}
                              >
                                <Icon size={14} />
                                {m.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex justify-between items-center text-sm font-semibold">
                          <span className="text-slate-600">Total Tagihan:</span>
                          <span className="text-lg font-bold text-slate-900">{formatRupiah(cartTotal)}</span>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Uang Diterima (Rp)
                          </label>
                          <input
                            type="number"
                            min="0"
                            placeholder="Contoh: 50000"
                            value={paidAmount}
                            onChange={(e) => setPaidAmount(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                          />

                          <div className="flex gap-1.5 mt-1.5">
                            <button
                              type="button"
                              onClick={() => setPaidAmount(String(cartTotal))}
                              className="text-[11px] px-2 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-100"
                            >
                              Uang Pas
                            </button>
                            <button
                              type="button"
                              onClick={() => setPaidAmount("50000")}
                              className="text-[11px] px-2 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-100"
                            >
                              Rp 50.000
                            </button>
                            <button
                              type="button"
                              onClick={() => setPaidAmount("100000")}
                              className="text-[11px] px-2 py-0.5 bg-white border border-slate-300 rounded hover:bg-slate-100"
                            >
                              Rp 100.000
                            </button>
                          </div>
                        </div>

                        <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200">
                          <span className="text-slate-500">Kembalian:</span>
                          <span className="font-bold text-emerald-700 text-sm">
                            {formatRupiah(changeAmount)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submittingCheckout || cart.length === 0}
                        className={`w-full py-2.5 rounded-xl font-bold text-sm text-white shadow-md transition flex items-center justify-center gap-2 ${
                          submittingCheckout || cart.length === 0
                            ? "bg-slate-300 cursor-not-allowed"
                            : "bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99]"
                        }`}
                      >
                        {submittingCheckout ? (
                          <>
                            <RefreshCw size={16} className="animate-spin" />
                            Memproses Checkout SQL...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={18} />
                            Proses Transaksi &amp; Simpan
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: MANAJEMEN OBAT */}
            {activeTab === "medicines" && (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-3">
                  <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    <div className="relative flex-1 md:w-64">
                      <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
                      <input
                        type="text"
                        placeholder="Cari obat..."
                        value={medSearch}
                        onChange={(e) => setMedSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <select
                      value={medCategoryFilter}
                      onChange={(e) => setMedCategoryFilter(e.target.value)}
                      className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm bg-white"
                    >
                      <option value="">Semua Kategori</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setMedFilterLowStock(!medFilterLowStock)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        medFilterLowStock
                          ? "bg-amber-100 text-amber-800 border-amber-300"
                          : "bg-white text-slate-600 border-slate-300"
                      }`}
                    >
                      ⚠️ Stok Menipis
                    </button>

                    <button
                      type="button"
                      onClick={() => setMedFilterExpiring(!medFilterExpiring)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        medFilterExpiring
                          ? "bg-rose-100 text-rose-800 border-rose-300"
                          : "bg-white text-slate-600 border-slate-300"
                      }`}
                    >
                      ⏳ Hampir Expired (&lt; 90 hari)
                    </button>
                  </div>

                  <button
                    onClick={openAddMedicineModal}
                    className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 shadow"
                  >
                    <PlusCircle size={16} /> Tambah Obat Baru
                  </button>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-600">
                      <thead className="bg-slate-50 text-slate-700 text-xs uppercase font-semibold border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Kode &amp; Nama Obat</th>
                          <th className="px-3 py-3">Kategori</th>
                          <th className="px-3 py-3">Satuan</th>
                          <th className="px-3 py-3 text-right">Harga Beli</th>
                          <th className="px-3 py-3 text-right">Harga Jual</th>
                          <th className="px-3 py-3 text-center">Stok</th>
                          <th className="px-3 py-3">Kedaluwarsa</th>
                          <th className="px-3 py-3">Lokasi</th>
                          <th className="px-4 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredMedList.map((m) => {
                          const daysLeft = getDaysUntilExpiry(m.expiryDate);
                          const isLow = m.stock <= m.minStock;

                          return (
                            <tr key={m.id} className="hover:bg-slate-50/80 transition">
                              <td className="px-4 py-3">
                                <div className="font-semibold text-slate-900">{m.name}</div>
                                <div className="text-xs text-slate-400 font-mono">
                                  {m.code} {m.genericName ? `• ${m.genericName}` : ""}
                                </div>
                                {m.prescriptionRequired && (
                                  <span className="inline-block mt-0.5 text-[10px] bg-red-100 text-red-700 px-1.5 py-0.2 rounded font-semibold">
                                    Resep Dokter
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-xs">{m.category?.name}</td>
                              <td className="px-3 py-3 text-xs">{m.unit}</td>
                              <td className="px-3 py-3 text-xs text-right font-mono">
                                {formatRupiah(m.purchasePrice)}
                              </td>
                              <td className="px-3 py-3 text-xs text-right font-mono font-bold text-emerald-700">
                                {formatRupiah(m.sellingPrice)}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${
                                    m.stock <= 0
                                      ? "bg-rose-100 text-rose-700"
                                      : isLow
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {m.stock}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-xs">
                                <div>{formatDateIndo(m.expiryDate)}</div>
                                {daysLeft <= 0 ? (
                                  <span className="text-[10px] text-red-600 font-bold">Kedaluwarsa</span>
                                ) : daysLeft <= 90 ? (
                                  <span className="text-[10px] text-amber-600 font-semibold">
                                    Sisa {daysLeft} hari
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-3 py-3 text-xs text-slate-500">{m.location || "-"}</td>
                              <td className="px-4 py-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => openEditMedicineModal(m)}
                                    className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 rounded"
                                    title="Edit Obat"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteMedicine(m.id, m.name)}
                                    className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded"
                                    title="Hapus Obat"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {filteredMedList.length === 0 && (
                          <tr>
                            <td colSpan={9} className="text-center py-8 text-slate-400">
                              Tidak ada data obat yang ditemukan.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: RIWAYAT TRANSAKSI */}
            {activeTab === "history" && (
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-slate-800">Riwayat Penjualan Kasir</h2>
                    <p className="text-xs text-slate-500">Semua transaksi struk yang tercatat di database PostgreSQL</p>
                  </div>
                  <button
                    onClick={fetchTransactions}
                    className="flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg font-medium"
                  >
                    <RefreshCw size={14} /> Refresh Data
                  </button>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-600">
                      <thead className="bg-slate-50 text-slate-700 text-xs uppercase font-semibold border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">No. Invoice</th>
                          <th className="px-3 py-3">Waktu Transaksi</th>
                          <th className="px-3 py-3">Pelanggan</th>
                          <th className="px-3 py-3">Tipe</th>
                          <th className="px-3 py-3">Metode</th>
                          <th className="px-3 py-3 text-right">Total Tagihan</th>
                          <th className="px-3 py-3 text-right">Dibayar</th>
                          <th className="px-3 py-3 text-right">Kembalian</th>
                          <th className="px-4 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions.map((trx) => (
                          <tr key={trx.id} className="hover:bg-slate-50 transition">
                            <td className="px-4 py-3 font-mono font-bold text-slate-900 text-xs">
                              {trx.invoiceNumber}
                            </td>
                            <td className="px-3 py-3 text-xs">{formatDateTimeIndo(trx.createdAt)}</td>
                            <td className="px-3 py-3 text-xs">
                              <span className="font-medium text-slate-800">{trx.customerName}</span>
                              <div className="text-[11px] text-slate-400">Kasir: {trx.cashierName}</div>
                            </td>
                            <td className="px-3 py-3 text-xs">
                              {trx.isPrescription ? (
                                <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-[11px] font-semibold">
                                  Resep Dokter ({trx.doctorName || "-"})
                                </span>
                              ) : (
                                <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px]">
                                  Umum (Bebas)
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-xs font-semibold">{trx.paymentMethod}</td>
                            <td className="px-3 py-3 text-xs text-right font-bold text-slate-900 font-mono">
                              {formatRupiah(trx.totalAmount)}
                            </td>
                            <td className="px-3 py-3 text-xs text-right font-mono">
                              {formatRupiah(trx.paidAmount)}
                            </td>
                            <td className="px-3 py-3 text-xs text-right font-mono text-emerald-700">
                              {formatRupiah(trx.changeAmount)}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                onClick={() => setSelectedTransactionDetail(trx)}
                                className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 rounded font-medium border border-slate-200"
                              >
                                Lihat Struk
                              </button>
                            </td>
                          </tr>
                        ))}
                        {transactions.length === 0 && (
                          <tr>
                            <td colSpan={9} className="text-center py-8 text-slate-400">
                              Belum ada transaksi penjualan yang dilakukan.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: DASHBOARD & ANALITIK */}
            {activeTab === "dashboard" && dashboard && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500 uppercase">Omzet Hari Ini</p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">
                      {formatRupiah(dashboard.summary.todayRevenue)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {dashboard.summary.todayTransactionCount} transaksi hari ini
                    </p>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500 uppercase">Total Omzet Keseluruhan</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">
                      {formatRupiah(dashboard.summary.totalRevenue)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {dashboard.summary.totalTransactions} total transaksi
                    </p>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500 uppercase">Obat Stok Menipis</p>
                    <p className="text-2xl font-bold text-amber-600 mt-1">
                      {dashboard.summary.lowStockCount} Obat
                    </p>
                    <p className="text-xs text-slate-400 mt-1">Stok &le; Stok Minimum</p>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500 uppercase">Mendekati Kedaluwarsa</p>
                    <p className="text-2xl font-bold text-rose-600 mt-1">
                      {dashboard.summary.expiringSoonCount} Obat
                    </p>
                    <p className="text-xs text-slate-400 mt-1">Dalam kurun waktu &lt; 90 hari</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
                    <div className="flex items-center gap-2 mb-3 text-amber-700 font-bold text-sm">
                      <AlertTriangle size={18} />
                      <h3>Daftar Obat Perlu Re-order (Stok Menipis)</h3>
                    </div>
                    {dashboard.alerts.lowStock.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">Semua stok obat aman</p>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                        {dashboard.alerts.lowStock.map((m) => (
                          <div key={m.id} className="py-2 flex items-center justify-between text-xs">
                            <div>
                              <p className="font-semibold text-slate-800">{m.name}</p>
                              <p className="text-slate-400">{m.code} • Min: {m.minStock} {m.unit}</p>
                            </div>
                            <span className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-bold">
                              Sisa: {m.stock} {m.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
                    <div className="flex items-center gap-2 mb-3 text-rose-700 font-bold text-sm">
                      <Clock size={18} />
                      <h3>Daftar Obat Mendekati / Lewat Kedaluwarsa</h3>
                    </div>
                    {dashboard.alerts.expiringSoon.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">Tidak ada obat mendekati kedaluwarsa</p>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                        {dashboard.alerts.expiringSoon.map((m) => {
                          const days = getDaysUntilExpiry(m.expiryDate);
                          return (
                            <div key={m.id} className="py-2 flex items-center justify-between text-xs">
                              <div>
                                <p className="font-semibold text-slate-800">{m.name}</p>
                                <p className="text-slate-400">Exp: {formatDateIndo(m.expiryDate)}</p>
                              </div>
                              <span
                                className={`px-2 py-1 rounded font-bold ${
                                  days <= 0 ? "bg-red-100 text-red-700" : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {days <= 0 ? "Kedaluwarsa" : `${days} hari lagi`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: BELAJAR BACKEND SQL MURNI */}
            {activeTab === "learn" && (
              <div className="space-y-6 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <BookOpen className="text-blue-600" /> Panduan Pembelajaran Backend SQL Murni (PostgreSQL)
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Seluruh endpoint backend kini menggunakan JavaScript murni dan query SQL standar (tanpa Prisma ORM).
                  </p>
                </div>

                <div className="bg-blue-50/60 border border-blue-200 p-4 rounded-xl space-y-2">
                  <h3 className="font-bold text-blue-900 text-sm flex items-center gap-2">
                    <ShieldAlert size={18} className="text-blue-700" />
                    1. Transaksi Kasir Menggunakan Perintah SQL Asli (BEGIN, COMMIT, ROLLBACK)
                  </h3>
                  <p className="text-xs text-blue-950 leading-relaxed">
                    Di file <code className="font-bold text-blue-800">src/app/api/transactions/route.js</code>, transaksi kasir dijalankan langsung menggunakan standar SQL ACID:
                  </p>
                  <ul className="list-disc list-inside text-xs text-blue-900 space-y-1 ml-2 font-mono">
                    <li>await client.query(&quot;BEGIN&quot;) -- Memulai transaksi</li>
                    <li>SELECT * FROM medicines WHERE id = $1 FOR UPDATE -- Mengunci baris obat (Row Locking)</li>
                    <li>UPDATE medicines SET stock = stock - $1 WHERE id = $2 -- Memotong stok fisik</li>
                    <li>INSERT INTO transactions (...) VALUES (...) RETURNING * -- Simpan nota faktur</li>
                    <li>await client.query(&quot;COMMIT&quot;) -- Simpan permanen</li>
                    <li>await client.query(&quot;ROLLBACK&quot;) -- Batalkan semua jika stok kurang / error</li>
                  </ul>
                </div>

                <div className="space-y-3">
                  <h3 className="font-bold text-slate-800 text-sm">2. Contoh File Skema SQL Standar (DDL):</h3>
                  <p className="text-xs text-slate-600">
                    Anda dapat membuka file <code className="font-bold text-emerald-700">backend/database/schema.sql</code> di pgAdmin atau DBeaver untuk melihat struktur tabel murni:
                  </p>
                  <div className="bg-slate-900 text-slate-100 p-4 rounded-lg font-mono text-xs overflow-x-auto">
                    <pre>{`CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE medicines (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category_id INTEGER REFERENCES categories(id),
    purchase_price NUMERIC(12,2) NOT NULL,
    selling_price NUMERIC(12,2) NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    min_stock INTEGER NOT NULL DEFAULT 10,
    expiry_date TIMESTAMP WITH TIME ZONE NOT NULL
);`}</pre>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* MODAL 1: FORM TAMBAH / EDIT OBAT */}
      {isMedicineModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 text-base">
                {editingMedicine ? "Edit Data Obat" : "Tambah Obat Baru ke Katalog"}
              </h3>
              <button
                onClick={() => setIsMedicineModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Kode Obat (SKU)</label>
                  <input
                    type="text"
                    required
                    value={medFormData.code}
                    onChange={(e) => setMedFormData({ ...medFormData, code: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono uppercase"
                    placeholder="OBT-001"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Kategori</label>
                  <select
                    value={medFormData.categoryId}
                    onChange={(e) => setMedFormData({ ...medFormData, categoryId: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Nama Dagang Obat</label>
                <input
                  type="text"
                  required
                  value={medFormData.name}
                  onChange={(e) => setMedFormData({ ...medFormData, name: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                  placeholder="Contoh: Paracetamol 500mg (Sanmol)"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Zat Aktif / Generik (Opsional)</label>
                <input
                  type="text"
                  value={medFormData.genericName}
                  onChange={(e) => setMedFormData({ ...medFormData, genericName: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  placeholder="Contoh: Paracetamol"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Satuan</label>
                  <input
                    type="text"
                    required
                    value={medFormData.unit}
                    onChange={(e) => setMedFormData({ ...medFormData, unit: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                    placeholder="Strip / Botol / Box"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Harga Beli (Modal)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={medFormData.purchasePrice}
                    onChange={(e) => setMedFormData({ ...medFormData, purchasePrice: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Harga Jual</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={medFormData.sellingPrice}
                    onChange={(e) => setMedFormData({ ...medFormData, sellingPrice: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-emerald-700"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Stok Saat Ini</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={medFormData.stock}
                    onChange={(e) => setMedFormData({ ...medFormData, stock: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Stok Minimum (Alert)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={medFormData.minStock}
                    onChange={(e) => setMedFormData({ ...medFormData, minStock: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Tgl Kedaluwarsa</label>
                  <input
                    type="date"
                    required
                    value={medFormData.expiryDate}
                    onChange={(e) => setMedFormData({ ...medFormData, expiryDate: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center pt-1">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Lokasi Penyimpanan Rak</label>
                  <input
                    type="text"
                    value={medFormData.location}
                    onChange={(e) => setMedFormData({ ...medFormData, location: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded"
                    placeholder="Rak A-01"
                  />
                </div>
                <div className="flex items-center pt-4">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={medFormData.prescriptionRequired}
                      onChange={(e) =>
                        setMedFormData({ ...medFormData, prescriptionRequired: e.target.checked })
                      }
                      className="rounded text-red-600 focus:ring-red-500"
                    />
                    <span>Wajib Resep Dokter (Obat Keras)</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsMedicineModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow"
                >
                  Simpan Data Obat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: STRUK INVOICE */}
      {(completedTransaction || selectedTransactionDetail) && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => {
                setCompletedTransaction(null);
                setSelectedTransactionDetail(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>

            {completedTransaction && (
              <div className="text-center mb-4">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
                  <CheckCircle2 size={28} />
                </div>
                <h3 className="font-bold text-slate-800 text-lg">Transaksi Sukses!</h3>
                <p className="text-xs text-slate-500">Stok obat telah otomatis diperbarui di database PostgreSQL.</p>
              </div>
            )}

            {(() => {
              const trx = completedTransaction || selectedTransactionDetail;
              return (
                <div className="border border-dashed border-slate-300 bg-slate-50/50 p-4 rounded-xl font-mono text-xs text-slate-800">
                  <div className="text-center pb-2 border-b border-dashed border-slate-300">
                    <p className="font-bold text-sm">APOTEK SEHAT SENTOSA</p>
                    <p className="text-[10px] text-slate-500">Jl. Farmasi Raya No. 10 • Telp: (021) 555-8899</p>
                  </div>

                  <div className="py-2 border-b border-dashed border-slate-300 space-y-0.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">No. Invoice:</span>
                      <span className="font-bold">{trx.invoiceNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Waktu:</span>
                      <span>{formatDateTimeIndo(trx.createdAt)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Kasir:</span>
                      <span>{trx.cashierName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pelanggan:</span>
                      <span>{trx.customerName}</span>
                    </div>
                    {trx.isPrescription && (
                      <div className="flex justify-between text-blue-700">
                        <span>Dokter:</span>
                        <span>{trx.doctorName || "Resep Dokter"}</span>
                      </div>
                    )}
                  </div>

                  <div className="py-2 border-b border-dashed border-slate-300 space-y-1.5">
                    {trx.items &&
                      trx.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between text-[11px]">
                          <div className="flex-1">
                            <p className="font-medium">{it.medicineName}</p>
                            <p className="text-slate-500 text-[10px]">
                              {it.quantity} x {formatRupiah(it.unitPrice)}
                            </p>
                          </div>
                          <div className="font-bold">{formatRupiah(it.subtotal)}</div>
                        </div>
                      ))}
                  </div>

                  <div className="pt-2 space-y-1 text-[11px]">
                    <div className="flex justify-between font-bold text-sm">
                      <span>TOTAL:</span>
                      <span>{formatRupiah(trx.totalAmount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>BAYAR ({trx.paymentMethod}):</span>
                      <span>{formatRupiah(trx.paidAmount)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>KEMBALI:</span>
                      <span>{formatRupiah(trx.changeAmount)}</span>
                    </div>
                  </div>

                  <div className="text-center pt-3 text-[10px] text-slate-400 border-t border-dashed border-slate-300 mt-2">
                    <p>Terima kasih atas kunjungan Anda</p>
                    <p>Semoga lekas sembuh!</p>
                  </div>
                </div>
              );
            })()}

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Printer size={15} /> Cetak Struk
              </button>
              <button
                onClick={() => {
                  setCompletedTransaction(null);
                  setSelectedTransactionDetail(null);
                }}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
              >
                Tutup / Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
