import type { SupabaseClient } from "@supabase/supabase-js";

export type EffectiveOpeningBalance = {
  openingBalance: number;
  isManual: boolean;
};

function parseAmount(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : 0;
  }

  return 0;
}

export function getPreviousMonth(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;

  const year = Number(match[1]);
  const monthNumber = Number(match[2]);

  if (monthNumber < 1 || monthNumber > 12) return month;

  if (monthNumber === 1) {
    return `${String(year - 1).padStart(4, "0")}-12`;
  }

  return `${String(year).padStart(4, "0")}-${String(monthNumber - 1).padStart(2, "0")}`;
}

export function parseEffectiveOpeningBalance(data: unknown): EffectiveOpeningBalance {
  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        opening_balance?: unknown;
        is_manual?: unknown;
      }
    | null
    | undefined;

  return {
    openingBalance: parseAmount(row?.opening_balance),
    isManual: row?.is_manual === true,
  };
}

export async function fetchEffectiveOpeningBalance(
  client: SupabaseClient,
  month: string
): Promise<{ balance: EffectiveOpeningBalance; error: string | null }> {
  const { data, error } = await client.rpc("get_effective_opening_balance", {
    p_month: `${month}-01`,
  });

  if (error) {
    return {
      balance: { openingBalance: 0, isManual: false },
      error: error.message,
    };
  }

  return {
    balance: parseEffectiveOpeningBalance(data),
    error: null,
  };
}
