import Link from "next/link";
import { FOOTER_LINKS, SITE_INFO } from "@/lib/site-info";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <p className="site-footer-note">
          <strong>{SITE_INFO.name}</strong>
          <span aria-hidden="true">·</span>
          Keuangan lebih teratur
        </p>

        <nav
          className="site-footer-links"
          aria-label="Kebijakan, ketentuan, dan bantuan"
        >
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
