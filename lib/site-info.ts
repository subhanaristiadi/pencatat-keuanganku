export const SITE_INFO = {
  name: "Pencatat Keuanganku",
  operator: "Pencatat Keuanganku",
  contactEmail: "subhanaris.rachman@gmail.com",
  updatedLabel: "30 Desember 2026",
  updatedIso: "2026-12-30",
} as const;

export const CONTACT_MAILTO = `mailto:${SITE_INFO.contactEmail}`;

export const FOOTER_LINKS = [
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
  { href: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { href: "/pusat-bantuan", label: "Pusat Bantuan" },
] as const;
