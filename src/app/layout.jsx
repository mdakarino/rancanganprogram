import "./globals.css";

export const metadata = {
  title: "POS Apotek - Point of Sale & Manajemen Obat",
  description: "Sistem Kasir dan Manajemen Stok Apotek dengan Next.js dan PostgreSQL",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
