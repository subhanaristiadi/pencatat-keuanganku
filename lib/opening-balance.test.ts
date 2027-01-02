import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchEffectiveOpeningBalance,
  getPreviousMonth,
  parseEffectiveOpeningBalance,
} from "./opening-balance";

describe("getPreviousMonth", () => {
  it("returns the previous calendar month", () => {
    expect(getPreviousMonth("2026-12")).toBe("2026-11");
    expect(getPreviousMonth("2026-03")).toBe("2026-02");
  });

  it("crosses the year boundary for January", () => {
    expect(getPreviousMonth("2027-01")).toBe("2026-12");
    expect(getPreviousMonth("2000-01")).toBe("1999-12");
  });

  it("returns the input when the month is invalid", () => {
    expect(getPreviousMonth("2026-13")).toBe("2026-13");
    expect(getPreviousMonth("invalid")).toBe("invalid");
  });
});

describe("parseEffectiveOpeningBalance", () => {
  it("parses numeric strings and manual flag from the RPC row", () => {
    expect(
      parseEffectiveOpeningBalance([
        { opening_balance: "1250000.00", is_manual: false },
      ])
    ).toEqual({ openingBalance: 1250000, isManual: false });
  });

  it("accepts an object response and negative balances", () => {
    expect(
      parseEffectiveOpeningBalance({ opening_balance: -50000, is_manual: true })
    ).toEqual({ openingBalance: -50000, isManual: true });
  });

  it("falls back to zero for missing or invalid data", () => {
    expect(parseEffectiveOpeningBalance([])).toEqual({
      openingBalance: 0,
      isManual: false,
    });
    expect(
      parseEffectiveOpeningBalance([{ opening_balance: "", is_manual: "true" }])
    ).toEqual({ openingBalance: 0, isManual: false });
    expect(
      parseEffectiveOpeningBalance([{ opening_balance: "not-a-number" }])
    ).toEqual({ openingBalance: 0, isManual: false });
  });
});

describe("fetchEffectiveOpeningBalance", () => {
  it("calls the RPC with the first day of the selected month", async () => {
    const calls: Array<[string, unknown]> = [];
    const client = {
      rpc: (name: string, params: unknown) => {
        calls.push([name, params]);
        return Promise.resolve({
          data: [{ opening_balance: 750000, is_manual: false }],
          error: null,
        });
      },
    } as unknown as SupabaseClient;

    const result = await fetchEffectiveOpeningBalance(client, "2027-01");

    expect(calls).toEqual([
      ["get_effective_opening_balance", { p_month: "2027-01-01" }],
    ]);
    expect(result).toEqual({
      balance: { openingBalance: 750000, isManual: false },
      error: null,
    });
  });

  it("returns the RPC error message", async () => {
    const client = {
      rpc: () =>
        Promise.resolve({
          data: null,
          error: { message: "function not found" },
        }),
    } as unknown as SupabaseClient;

    const result = await fetchEffectiveOpeningBalance(client, "2027-01");

    expect(result).toEqual({
      balance: { openingBalance: 0, isManual: false },
      error: "function not found",
    });
  });
});
