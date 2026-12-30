import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import BrandMark from "../brand-mark";
import SiteFooter from "../site-footer";
import ThemeToggle from "../theme-toggle";

export default function InfoLayout({ children }: { children: ReactNode }) {
  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Pencatat Keuanganku">
          <span className="brand-mark">
            <BrandMark size={28} />
          </span>
          <span>
            <strong>Pencatat Keuanganku</strong>
            <small>Keuangan lebih teratur</small>
          </span>
        </Link>

        <div className="account">
          <ThemeToggle />
          <Link className="info-app-link" href="/">
            Buka aplikasi
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {children}

      <SiteFooter />
    </main>
  );
}
