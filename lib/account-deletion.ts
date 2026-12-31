import { SITE_INFO } from "./site-info";

export type DeleteAccountRequest = {
  address: string;
  subject: string;
  body: string;
  mailto: string;
  gmailUrl: string;
};

export function buildDeleteAccountRequest({
  username,
  email,
}: {
  username: string | null;
  email: string;
}): DeleteAccountRequest {
  const address = SITE_INFO.contactEmail;
  const accountName = username?.trim() || email.trim();
  const subject = `Permintaan Hapus Akun: ${accountName}`;
  const body = [
    "Halo,",
    "",
    "Saya ingin meminta penghapusan akun Pencatat Keuanganku saya.",
    "",
    `Username: ${username ? `@${username}` : "(belum diatur)"}`,
    `Email terdaftar: ${email}`,
    "",
    "Terima kasih.",
  ].join("\n");

  return {
    address,
    subject,
    body,
    mailto: `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    gmailUrl: `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(address)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}
