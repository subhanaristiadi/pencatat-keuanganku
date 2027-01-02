export const SITE_INFO = {
  name: "Pencatat Keuanganku",
  operator: "Pencatat Keuanganku",
  contactEmail: "subhanaris.rachman@gmail.com",
  updatedLabel: "2 Januari 2027",
  updatedIso: "2027-01-02",
} as const;

export const CONTACT_MAILTO = `mailto:${SITE_INFO.contactEmail}`;

export const FOOTER_LINKS = [
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
  { href: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { href: "/pusat-bantuan", label: "Pusat Bantuan" },
] as const;
