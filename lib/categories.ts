import type { SupabaseClient } from "@supabase/supabase-js";
import type { TransactionType } from "./types";

export const CATEGORY_NAME_MAX_LENGTH = 30;

export const DEFAULT_CATEGORY_NAMES: Record<
  TransactionType,
  readonly string[]
> = {
  pengeluaran: ["Makanan", "Transport", "Belanja", "Tagihan", "Lainnya"],
  pemasukan: ["Gaji", "Lainnya"],
};

export type Category = {
  id: string;
  userId: string;
  tipe: TransactionType;
  name: string;
  systemKey: string | null;
  sortOrder: number;
};

export const CATEGORY_COLUMNS =
  "id, user_id, tipe, name, system_key, sort_order" as const;

export type CategoryRow = {
  id: string;
  user_id: string;
  tipe: string;
  name: string;
  system_key: string | null;
  sort_order: number | string | null;
};

export function parseCategoryRow(row: CategoryRow): Category | null {
  if (row.tipe !== "pemasukan" && row.tipe !== "pengeluaran") return null;

  const name = typeof row.name === "string" ? row.name.trim() : "";
  if (!name) return null;

  const rawSortOrder = Number(row.sort_order);

  return {
    id: row.id,
    userId: row.user_id,
    tipe: row.tipe,
    name,
    systemKey: row.system_key ?? null,
    sortOrder: Number.isFinite(rawSortOrder) ? rawSortOrder : 0,
  };
}

export function parseCategoryRows(rows: CategoryRow[]): Category[] {
  return rows.flatMap((row) => {
    const parsed = parseCategoryRow(row);
    return parsed ? [parsed] : [];
  });
}

export async function fetchCategories(
  client: SupabaseClient,
  userId: string
): Promise<{ categories: Category[]; error: string | null }> {
  const { data, error } = await client
    .from("categories")
    .select(CATEGORY_COLUMNS)
    .eq("user_id", userId)
    .order("tipe", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return { categories: [], error: error.message };
  }

  return {
    categories: parseCategoryRows((data ?? []) as CategoryRow[]),
    error: null,
  };
}

export type CategoryNameValidation =
  | { valid: true; name: string }
  | { valid: false; message: string };

export function validateCategoryName(
  input: string,
  existingNames: string[]
): CategoryNameValidation {
  const name = input.trim();

  if (!name) {
    return { valid: false, message: "Nama kategori wajib diisi." };
  }

  if (/[\u0000-\u001f\u007f]/.test(name)) {
    return {
      valid: false,
      message: "Nama kategori tidak boleh berisi karakter kontrol.",
    };
  }

  if (Array.from(name).length > CATEGORY_NAME_MAX_LENGTH) {
    return {
      valid: false,
      message: `Nama kategori maksimal ${CATEGORY_NAME_MAX_LENGTH} karakter.`,
    };
  }

  const normalized = name.toLowerCase();

  if (
    existingNames.some(
      (existing) => existing.trim().toLowerCase() === normalized
    )
  ) {
    return { valid: false, message: "Nama kategori sudah ada." };
  }

  return { valid: true, name };
}

export function categoriesForType(
  categories: Category[],
  tipe: TransactionType
): Category[] {
  return categories.filter((category) => category.tipe === tipe);
}

export function categoryNamesForType(
  categories: Category[],
  tipe: TransactionType
): string[] {
  const names = categoriesForType(categories, tipe).map(
    (category) => category.name
  );

  return names.length > 0 ? names : [...DEFAULT_CATEGORY_NAMES[tipe]];
}

export function optionsWithCurrent(
  names: string[],
  current: string | null | undefined
): string[] {
  if (!current || names.includes(current)) return names;
  return [...names, current];
}

export function pickCategoryForType(names: string[], current: string): string {
  if (names.includes(current)) return current;
  return names[0] ?? current;
}

export function describeCategoryError(error: {
  message: string;
  code?: string | null;
}): string {
  const message = error.message ?? "";

  if (message.includes("category_name_taken") || error.code === "23505") {
    return "Nama kategori sudah ada.";
  }

  if (message.includes("last_category")) {
    return "Minimal harus ada satu kategori untuk tiap tipe transaksi.";
  }

  if (message.includes("category_in_use")) {
    return "Kategori masih dipakai transaksi. Pilih kategori tujuan untuk memindahkan transaksi.";
  }

  if (message.includes("invalid_reassign_target")) {
    return "Kategori tujuan tidak valid.";
  }

  if (message.includes("category_not_found")) {
    return "Kategori tidak ditemukan. Muat ulang halaman.";
  }

  if (message.includes("invalid_category_name")) {
    return `Nama kategori wajib diisi dan maksimal ${CATEGORY_NAME_MAX_LENGTH} karakter.`;
  }

  if (message.includes("invalid_type")) {
    return "Tipe kategori tidak valid.";
  }

  if (
    error.code === "42501" ||
    /does not exist|schema cache|could not find the function/i.test(message)
  ) {
    return "Fitur kategori belum tersedia. Pastikan skema database terbaru sudah dijalankan.";
  }

  return `Gagal menyimpan kategori: ${message || "kesalahan tidak diketahui"}`;
}
