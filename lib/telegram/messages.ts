import { TransactionCategory, TransactionType } from "../types";

export const WITA_OFFSET_MS = 8 * 60 * 60 * 1000;
export const PENDING_TTL_MS = 15 * 60 * 1000;

const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export type TransactionPreview = {
  tanggal: string;
  tipe: TransactionType;
  jumlah: number | string;
  deskripsi: string;
  kategori: TransactionCategory;
};

/**
 * Converts a timestamp in milliseconds to a WITA calendar date. WITA is UTC+8
 * all year and has no daylight saving time.
 */
export function witaDateFromMilliseconds(milliseconds: number, fallbackMs = Date.now()): string {
  const safeMilliseconds = Number.isFinite(milliseconds) ? milliseconds : fallbackMs;
  return new Date(safeMilliseconds + WITA_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Converts a Telegram message timestamp (Unix seconds) to a WITA calendar
 * date. WITA is UTC+8 all year and has no daylight saving time.
 */
export function witaDateFromUnixSeconds(unixSeconds: number, fallbackMs = Date.now()): string {
  const milliseconds =
    Number.isFinite(unixSeconds) && unixSeconds > 0 ? unixSeconds * 1000 : fallbackMs;
  return witaDateFromMilliseconds(milliseconds, fallbackMs);
}

export function formatRupiah(amount: number | string): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "Rp 0";
  const formatted = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
  return `Rp ${formatted}`;
}

export function formatTanggal(tanggal: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggal);
  if (!match) return tanggal;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = BULAN[monthIndex];
  if (!monthName) return tanggal;
  return `${day} ${monthName} ${year}`;
}

function tipeLabel(tipe: TransactionType): string {
  return tipe === "pemasukan" ? "Pemasukan" : "Pengeluaran";
}

function transactionLines(transaction: TransactionPreview): string[] {
  return [
    `Tipe: ${tipeLabel(transaction.tipe)}`,
    `Kategori: ${transaction.kategori}`,
    `Deskripsi: ${transaction.deskripsi}`,
    `Jumlah: ${formatRupiah(transaction.jumlah)}`,
    `Tanggal: ${formatTanggal(transaction.tanggal)}`,
  ];
}

export function formatDraftMessage(transaction: TransactionPreview): string {
  return [
    "📝 Konfirmasi transaksi",
    "",
    ...transactionLines(transaction),
    "",
    "Tekan Simpan untuk mencatat ke aplikasi, atau Batal.",
  ].join("\n");
}

export function formatSavedMessage(transaction: TransactionPreview): string {
  return [
    "✅ Transaksi tersimpan",
    "",
    ...transactionLines(transaction),
    "",
    "Anda bisa mengedit atau menghapusnya lewat aplikasi.",
  ].join("\n");
}

export type DailyReminderKind = "nudge" | "thanks";

export const REMINDER_BUTTON_TEXT = "Buka aplikasi";

/**
 * Builds the single daily reminder. A recorded transaction changes the copy
 * to a thank-you message, but never suppresses the reminder.
 */
export function formatDailyReminderMessage(transactionCount: number): {
  kind: DailyReminderKind;
  text: string;
} {
  const count = Number.isFinite(transactionCount)
    ? Math.max(0, Math.trunc(transactionCount))
    : 0;

  if (count > 0) {
    return {
      kind: "thanks",
      text: [
        "✅ Terima kasih sudah mencatat keuangan hari ini.",
        "",
        `${count} transaksi sudah tercatat. Konsistensi seperti ini yang membuat keuanganmu makin rapi. 🌱`,
      ].join("\n"),
    };
  }

  return {
    kind: "nudge",
    text: [
      "🌱 Pengingat harian",
      "",
      "Belum ada catatan keuangan hari ini. Luangkan satu menit untuk mencatat pemasukan atau pengeluaranmu.",
      "",
      "Contoh: kopi 20rb atau gaji 5jt",
    ].join("\n"),
  };
}

export const UNLINKED_MESSAGE =
  "Akun Telegram ini belum terhubung ke Pencatat Keuanganku. Buka aplikasi, masuk, lalu pilih menu Telegram dan tekan Hubungkan Telegram.";

export const HELP_MESSAGE = [
  "Kirim pesan transaksi seperti:",
  "• belanja di alfamart 30rb",
  "• gaji masuk 5jt",
  "• bayar listrik 350rb",
  "",
  "Bot akan menentukan tipe dan kategori, lalu meminta konfirmasi Simpan atau Batal sebelum transaksi dicatat.",
  "",
  "Bot juga mengirim pengingat harian sekali sehari sekitar pukul 18.00 WITA selama akun Telegram terhubung.",
  "",
  "Perintah:",
  "/bantuan - tampilkan bantuan ini",
  "/batal - batalkan draft yang belum disimpan",
  "",
  "Untuk menghubungkan atau memutus akun, buka menu Telegram di aplikasi.",
].join("\n");

export const LINK_SUCCESS_MESSAGE = [
  "✅ Akun Telegram berhasil terhubung ke Pencatat Keuanganku.",
  "",
  "Bot akan mengirim pengingat harian sekali sehari sekitar pukul 18.00 WITA. Putuskan koneksi di aplikasi jika tidak ingin menerimanya.",
  "",
  "Coba kirim: belanja di alfamart 30rb",
].join("\n");

export const INVALID_LINK_MESSAGE =
  "Tautan tidak valid atau sudah kedaluwarsa. Buat tautan baru dari menu Telegram di aplikasi.";

export const CHAT_ALREADY_LINKED_MESSAGE =
  "Chat Telegram ini sudah terhubung ke akun aplikasi lain. Putuskan koneksi dari aplikasi tersebut terlebih dahulu.";

export const START_WITHOUT_LINK_MESSAGE =
  "Akun Telegram ini belum terhubung. Buka aplikasi Pencatat Keuanganku, masuk, lalu pilih menu Telegram dan tekan Hubungkan Telegram.";

export const NO_PENDING_MESSAGE = "Tidak ada draft yang menunggu konfirmasi.";
export const PENDING_CANCELLED_MESSAGE =
  "Semua draft yang belum disimpan telah dibatalkan. Tidak ada transaksi yang dicatat.";
export const LINK_REVOKED_MESSAGE =
  "Akun Telegram ini sudah tidak terhubung ke aplikasi. Hubungkan lagi dari menu Telegram di aplikasi.";
