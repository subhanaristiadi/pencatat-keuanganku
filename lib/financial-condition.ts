export type FinancialConditionStatus =
  | "aman"
  | "waspada"
  | "tidak_aman"
  | "belum_diatur"
  | "belum_berjalan";

export type FinancialCondition = {
  status: FinancialConditionStatus;
  label: string;
  percentUsed: number | null;
  remaining: number | null;
};

export const FINANCIAL_CONDITION_LABELS: Record<
  FinancialConditionStatus,
  string
> = {
  aman: "Aman",
  waspada: "Waspada",
  tidak_aman: "Tidak aman",
  belum_diatur: "Belum diatur",
  belum_berjalan: "Belum berjalan",
};

function condition(
  status: FinancialConditionStatus,
  percentUsed: number | null = null,
  remaining: number | null = null
): FinancialCondition {
  return {
    status,
    label: FINANCIAL_CONDITION_LABELS[status],
    percentUsed,
    remaining,
  };
}

/**
 * Menentukan kondisi keuangan bulan terpilih berdasarkan total pengeluaran
 * dan limit pengeluaran bulanan.
 *
 * - Bulan setelah bulan berjalan: "belum_berjalan".
 * - Limit kosong/tidak valid: "belum_diatur".
 * - Pengeluaran < 80% limit: "aman".
 * - 80% <= pengeluaran <= 100% limit: "waspada".
 * - Pengeluaran > 100% limit: "tidak_aman".
 */
export function evaluateFinancialCondition({
  month,
  currentMonth,
  expense,
  limit,
}: {
  month: string;
  currentMonth: string;
  expense: number;
  limit: number | null;
}): FinancialCondition {
  if (month > currentMonth) {
    return condition("belum_berjalan");
  }

  if (limit === null || !Number.isFinite(limit) || limit <= 0) {
    return condition("belum_diatur");
  }

  const expenseCents =
    Number.isFinite(expense) && expense > 0 ? Math.round(expense * 100) : 0;
  const limitCents = Math.round(limit * 100);

  if (limitCents <= 0) {
    return condition("belum_diatur");
  }

  // Hindari pembagian floating point untuk batas 80% dan 100%.
  let status: FinancialConditionStatus;
  if (expenseCents * 5 < limitCents * 4) {
    status = "aman";
  } else if (expenseCents <= limitCents) {
    status = "waspada";
  } else {
    status = "tidak_aman";
  }

  return condition(
    status,
    (expenseCents / limitCents) * 100,
    (limitCents - expenseCents) / 100
  );
}

/**
 * Menampilkan persentase tanpa membulatkan ke atas agar teks persentase
 * tidak bertentangan dengan status (misalnya 79,99% tetap tampil di bawah 80%).
 */
export function formatConditionPercent(percentUsed: number): string {
  const truncated = Math.floor(percentUsed * 10) / 10;
  return `${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 1,
  }).format(truncated)}%`;
}
