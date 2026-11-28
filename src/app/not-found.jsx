import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-slate-200 text-center">
        <h1 className="text-4xl font-extrabold text-emerald-600 mb-2">404</h1>
        <h2 className="text-lg font-bold text-slate-800 mb-2">Halaman Tidak Ditemukan</h2>
        <p className="text-sm text-slate-600 mb-6">
          Halaman yang Anda tuju tidak tersedia atau rute URL salah.
        </p>
        <Link
          href="/"
          className="inline-block w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition-all duration-200"
        >
          Kembali ke Aplikasi Kasir
        </Link>
      </div>
    </div>
  );
}
