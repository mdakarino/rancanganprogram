"use client";

export default function GlobalError({ error, reset }) {
  return (
    <html>
      <body className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-red-100 text-center">
          <h2 className="text-xl font-bold text-red-600 mb-2">Terjadi Kendala Sistem</h2>
          <p className="text-sm text-slate-600 mb-6">
            {error?.message || "Aplikasi mengalami kendala kritis. Silakan coba kembali."}
          </p>
          <button
            onClick={() => reset()}
            className="w-full py-3 px-4 bg-emerald-600 text-white font-semibold rounded-xl shadow-md"
          >
            Coba Lagi
          </button>
        </div>
      </body>
    </html>
  );
}
