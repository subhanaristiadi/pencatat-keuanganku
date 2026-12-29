import { TransactionCategory, TransactionType } from "../types";

export const MAX_TRANSACTION_AMOUNT = 999_999_999_999.99;
const MAX_DESCRIPTION_LENGTH = 500;

export type ParsedTransaction = {
  tipe: TransactionType;
  jumlah: number;
  deskripsi: string;
  kategori: TransactionCategory;
};

export type ParseResult =
  | { ok: true; transaction: ParsedTransaction }
  | {
      ok: false;
      code: "missing_amount" | "ambiguous_amount" | "invalid_amount" | "invalid_description";
      message: string;
    };

type AmountMatch = {
  start: number;
  end: number;
  amount: number;
  valid: boolean;
};

const AMOUNT_PATTERN =
  /(?<![\p{L}\p{N}])(?:(rp\.?|idr)\s*)?(\d+(?:[.,]\d+)*)(?:\s*(rb|ribu|k|jt|juta))?(?![\p{L}\p{N}])/giu;

const THOUSANDS_GROUPING = /^\d{1,3}([.,]\d{3})+$/;
const DECIMAL_NUMBER = /^\d+[.,]\d{1,2}$/;

function unitMultiplier(unit: string | undefined): number {
  switch ((unit ?? "").toLowerCase()) {
    case "k":
    case "rb":
    case "ribu":
      return 1_000;
    case "jt":
    case "juta":
      return 1_000_000;
    default:
      return 1;
  }
}

/**
 * Converts an Indonesian-formatted number to a rupiah amount.
 * Supported examples: 30rb, 30 ribu, 30k, 30.000, Rp 30.000, 1,5jt, 2 juta.
 * Returns null for ambiguous or fractional-rupiah tokens.
 */
export function parseAmount(numberText: string, unit?: string): number | null {
  const cleaned = numberText.trim();
  if (!cleaned) return null;

  let numeric: number;

  if (/^\d+$/.test(cleaned)) {
    numeric = Number(cleaned);
  } else if (THOUSANDS_GROUPING.test(cleaned)) {
    numeric = Number(cleaned.replace(/[.,]/g, ""));
  } else if (DECIMAL_NUMBER.test(cleaned)) {
    numeric = Number(cleaned.replace(",", "."));
  } else {
    // Examples such as 1.50.000 or 30,00,00 are not valid Indonesian formats.
    return null;
  }

  const amount = numeric * unitMultiplier(unit);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount)) {
    return null;
  }
  if (amount > MAX_TRANSACTION_AMOUNT) return null;

  return amount;
}

function findAmountMatches(text: string): AmountMatch[] {
  const matches: AmountMatch[] = [];
  AMOUNT_PATTERN.lastIndex = 0;

  for (const match of text.matchAll(AMOUNT_PATTERN)) {
    const full = match[0];
    const numberText = match[2];
    const unit = match[3];
    const amount = parseAmount(numberText, unit);

    if (!numberText || !full) continue;

    matches.push({
      start: match.index ?? 0,
      end: (match.index ?? 0) + full.length,
      amount: amount ?? 0,
      valid: amount !== null,
    });
  }

  return matches;
}

function removeAmounts(text: string, matches: AmountMatch[]): string {
  let result = "";
  let cursor = 0;

  for (const match of matches) {
    result += `${text.slice(cursor, match.start)} `;
    cursor = match.end;
  }
  result += text.slice(cursor);

  return result
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:+\-–—]+/, "")
    .replace(/[\s,.;:+\-–—]+$/, "")
    .trim();
}

type CategoryRule = {
  kategori: TransactionCategory;
  keywords: string[];
};

// Order matters: more specific needs (food, transport, bills) are checked
// before the generic "beli"/"belanja" shopping rule.
const CATEGORY_RULES: CategoryRule[] = [
  {
    kategori: "Gaji",
    keywords: ["gaji", "gajian", "upah"],
  },
  {
    kategori: "Makanan",
    keywords: [
      "makan",
      "makanan",
      "sarapan",
      "lunch",
      "dinner",
      "jajan",
      "jajanan",
      "kopi",
      "coffee",
      "cafe",
      "kafe",
      "resto",
      "restoran",
      "warung",
      "warteg",
      "bakso",
      "mie",
      "mi ayam",
      "nasi",
      "nasi goreng",
      "ayam geprek",
      "sate",
      "gofood",
      "grabfood",
      "shopeefood",
      "aqua",
      "le minerale",
      "air mineral",
      "air minum",
      "teh",
      "es teh",
      "boba",
      "snack",
      "camilan",
      "roti",
      "kue",
      "buah",
      "sayur",
      "daging",
      "ikan",
      "telur",
      "beras",
      "sembako",
      "gula",
      "minyak goreng",
    ],
  },
  {
    kategori: "Transport",
    keywords: [
      "transport",
      "transportasi",
      "gojek",
      "goride",
      "gocar",
      "grab",
      "grabbike",
      "grabcar",
      "ojek",
      "ojol",
      "bensin",
      "bbm",
      "pertalite",
      "pertamax",
      "solar",
      "parkir",
      "tol",
      "e-toll",
      "etoll",
      "bus",
      "angkot",
      "kereta",
      "krl",
      "mrt",
      "lrt",
      "transjakarta",
      "taksi",
      "travel",
      "tiket",
      "pesawat",
      "kapal",
      "service motor",
      "servis motor",
      "service mobil",
      "servis mobil",
      "oli",
      "tambal ban",
      "tambal",
      "bengkel",
    ],
  },
  {
    kategori: "Tagihan",
    keywords: [
      "listrik",
      "pln",
      "pdam",
      "internet",
      "wifi",
      "indihome",
      "biznet",
      "pulsa",
      "paket data",
      "kuota",
      "bpjs",
      "asuransi",
      "cicilan",
      "kredit",
      "sewa",
      "kos",
      "kost",
      "kontrakan",
      "iuran",
      "pajak",
      "pbb",
      "stnk",
      "langganan",
      "netflix",
      "spotify",
      "youtube",
      "google one",
      "icloud",
      "tagihan",
      "utang",
      "hutang",
      "pinjaman",
      "paylater",
      "kartu kredit",
      "air",
    ],
  },
  {
    kategori: "Belanja",
    keywords: [
      "belanja",
      "beli",
      "alfamart",
      "alfamidi",
      "indomaret",
      "supermarket",
      "minimarket",
      "shopee",
      "tokopedia",
      "lazada",
      "blibli",
      "baju",
      "kaos",
      "celana",
      "sepatu",
      "sandal",
      "tas",
      "jaket",
      "elektronik",
      "hp",
      "handphone",
      "laptop",
      "tv",
      "kulkas",
      "perabot",
      "furniture",
      "furnitur",
      "alat tulis",
      "buku",
      "mainan",
      "kosmetik",
      "skincare",
      "sabun",
      "sampo",
      "shampoo",
      "deterjen",
      "perlengkapan",
      "toko",
      "mall",
      "pasar",
    ],
  },
];

const INCOME_KEYWORDS = [
  "pemasukan",
  "uang masuk",
  "gaji",
  "gajian",
  "upah",
  "bonus",
  "thr",
  "honor",
  "komisi",
  "pendapatan",
  "penghasilan",
  "refund",
  "cashback",
  "dibayar",
  "dapat uang",
  "terima uang",
  "menerima uang",
  "uang dari",
  "dividen",
  "bunga bank",
  "hadiah",
  "menang",
  "jual",
  "penjualan",
  "omzet",
  "omset",
];

// These phrases contain income keywords but describe money going out.
const EXPENSE_OVERRIDES = ["bayar gaji", "gaji karyawan", "gaji orang", "kasih bonus"];

function containsKeyword(normalizedText: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "iu");
  return pattern.test(normalizedText);
}

function containsAny(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => containsKeyword(text, keyword));
}

export function classifyTransaction(
  description: string
): { tipe: TransactionType; kategori: TransactionCategory } {
  const normalized = description.toLowerCase().replace(/\s+/g, " ").trim();
  const category =
    CATEGORY_RULES.find((rule) => containsAny(normalized, rule.keywords))?.kategori ??
    "Lainnya";

  const hasExpenseOverride = containsAny(normalized, EXPENSE_OVERRIDES);
  const isIncome = !hasExpenseOverride && containsAny(normalized, INCOME_KEYWORDS);
  const tipe: TransactionType = isIncome ? "pemasukan" : "pengeluaran";
  const kategori: TransactionCategory =
    category === "Gaji" && tipe !== "pemasukan" ? "Lainnya" : category;

  return { tipe, kategori };
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Parses a natural-language transaction message. The amount is removed from
 * the description, and type/category are inferred from Indonesian keywords.
 */
export function parseTransactionText(input: string): ParseResult {
  const text = input.replace(/\s+/g, " ").trim();
  const matches = findAmountMatches(text);

  if (matches.length === 0) {
    return {
      ok: false,
      code: "missing_amount",
      message:
        "Nominal belum ditemukan. Tulis jumlahnya, misalnya: belanja di alfamart 30rb.",
    };
  }

  if (matches.some((match) => !match.valid)) {
    return {
      ok: false,
      code: "invalid_amount",
      message:
        "Nominal tidak valid atau terlalu besar. Gunakan angka rupiah yang jelas, misalnya 30rb, 30.000, atau 1,5jt.",
    };
  }

  // Two non-currency-looking values in one message are usually ambiguous
  // (for example "beli 2 kopi 30rb" or a date/time).
  if (matches.length > 1) {
    const amounts = [...new Set(matches.map((match) => match.amount))];
    return {
      ok: false,
      code: "ambiguous_amount",
      message: `Ada lebih dari satu nominal (${amounts.map(formatRupiah).join(", ")}). Kirim satu transaksi dengan satu nominal saja.`,
    };
  }

  const match = matches[0];
  if (match.amount <= 0) {
    return {
      ok: false,
      code: "invalid_amount",
      message: "Nominal harus lebih besar dari Rp0.",
    };
  }

  const deskripsi = removeAmounts(text, matches);
  if (!deskripsi) {
    return {
      ok: false,
      code: "invalid_description",
      message:
        "Deskripsi belum ada. Tulis keterangannya, misalnya: belanja di alfamart 30rb.",
    };
  }

  if (deskripsi.length > MAX_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      code: "invalid_description",
      message: `Deskripsi terlalu panjang. Maksimal ${MAX_DESCRIPTION_LENGTH} karakter.`,
    };
  }

  const { tipe, kategori } = classifyTransaction(deskripsi);

  return {
    ok: true,
    transaction: {
      tipe,
      jumlah: match.amount,
      deskripsi,
      kategori,
    },
  };
}
