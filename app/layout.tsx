import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pencatat Keuanganku",
  description: "Catat pemasukan dan pengeluaran secara sederhana."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          (() => {
            let theme;
            try { theme = localStorage.getItem('pencatat-keuanganku:theme'); } catch {}
            document.documentElement.dataset.theme = theme === 'dark' ||
              (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
              ? 'dark' : 'light';
          })();
        ` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
