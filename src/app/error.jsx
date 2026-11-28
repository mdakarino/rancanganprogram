"use client";

import React, { useEffect } from "react";

export default function ErrorBoundary({ error, reset }) {
  useEffect(() => {
    console.error("Terjadi error pada halaman:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-red-100 text-center">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
          !
        </div>
        <h2 className="text-xl font-bold text-slate-800 mb-2">Terjadi Sedikit Kendala</h2>
        <p className="text-sm text-slate-600 mb-6">
          {error?.message || "Halaman tidak dapat dimuat dengan sempurna. Silakan muat ulang atau coba lagi."}
        </p>
        <button
          onClick={() => reset()}
          className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-md transition-all duration-200"
        >
          Muat Ulang Halaman
        </button>
      </div>
    </div>
  );
}
