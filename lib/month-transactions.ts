import type { SupabaseClient } from "@supabase/supabase-js";
import type { Transaction } from "./types";

export function getMonthDateRange(month: string): {
  startDate: string;
  endDate: string;
} {
  const [year, monthNumber] = month.split("-").map(Number);
  const nextYear = monthNumber === 12 ? year + 1 : year;
  const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;

  return {
    startDate: `${month}-01`,
    endDate: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`,
  };
}

export async function fetchMonthTransactions(
  client: SupabaseClient,
  userId: string,
  month: string,
  pageSize = 1000
): Promise<{ transactions: Transaction[]; error: string | null }> {
  const { startDate, endDate } = getMonthDateRange(month);
  const allRows: Transaction[] = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from("transactions")
      .select("id,user_id,tanggal,tipe,jumlah,deskripsi,kategori,created_at")
      .eq("user_id", userId)
      .gte("tanggal", startDate)
      .lt("tanggal", endDate)
      .order("tanggal", { ascending: false })
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      return { transactions: [], error: error.message };
    }

    const rows = (data ?? []) as Transaction[];
    allRows.push(...rows);

    if (rows.length < pageSize) break;
  }

  return { transactions: allRows, error: null };
}
