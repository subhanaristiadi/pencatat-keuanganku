import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchMonthTransactions } from "./month-transactions";
import type { Transaction } from "./types";

function transaction(id: string, tanggal: string): Transaction {
  return {
    id,
    user_id: "user-1",
    tanggal,
    tipe: "pengeluaran",
    jumlah: 10000,
    deskripsi: `Transaksi ${id}`,
    kategori: "Makanan",
    created_at: "2026-11-01T00:00:00Z",
  };
}

type QueryResult = {
  data: Transaction[] | null;
  error: { message: string } | null;
};

function createFakeClient(results: QueryResult[]) {
  const calls: Array<[string, ...unknown[]]> = [];
  let resultIndex = 0;

  const builder = {
    select: (...args: unknown[]) => {
      calls.push(["select", ...args]);
      return builder;
    },
    eq: (...args: unknown[]) => {
      calls.push(["eq", ...args]);
      return builder;
    },
    gte: (...args: unknown[]) => {
      calls.push(["gte", ...args]);
      return builder;
    },
    lt: (...args: unknown[]) => {
      calls.push(["lt", ...args]);
      return builder;
    },
    order: (...args: unknown[]) => {
      calls.push(["order", ...args]);
      return builder;
    },
    range: (...args: unknown[]) => {
      calls.push(["range", ...args]);
      return Promise.resolve(results[resultIndex++]);
    },
  };

  const client = {
    from: (table: string) => {
      calls.push(["from", table]);
      return builder;
    },
  } as unknown as SupabaseClient;

  return { client, calls };
}

describe("fetchMonthTransactions", () => {
  it("paginates until a short page and filters by user, month, and ordering", async () => {
    const first = transaction("1", "2026-11-30");
    const second = transaction("2", "2026-11-15");
    const third = transaction("3", "2026-11-01");
    const { client, calls } = createFakeClient([
      { data: [first, second], error: null },
      { data: [third], error: null },
    ]);

    const result = await fetchMonthTransactions(client, "user-1", "2026-11", 2);

    expect(result.error).toBeNull();
    expect(result.transactions.map((row) => row.id)).toEqual(["1", "2", "3"]);
    expect(calls.filter((call) => call[0] === "from")).toEqual([
      ["from", "transactions"],
      ["from", "transactions"],
    ]);
    expect(calls.filter((call) => call[0] === "range")).toEqual([
      ["range", 0, 1],
      ["range", 2, 3],
    ]);
    expect(calls).toContainEqual(["eq", "user_id", "user-1"]);
    expect(calls).toContainEqual(["gte", "tanggal", "2026-11-01"]);
    expect(calls).toContainEqual(["lt", "tanggal", "2026-12-01"]);
    expect(calls.filter((call) => call[0] === "order").slice(0, 2)).toEqual([
      ["order", "tanggal", { ascending: false }],
      ["order", "created_at", { ascending: false }],
    ]);
  });

  it("returns an error and discards partial rows when a later page fails", async () => {
    const { client } = createFakeClient([
      { data: [transaction("1", "2026-11-30")], error: null },
      { data: null, error: { message: "network error" } },
    ]);

    const result = await fetchMonthTransactions(client, "user-1", "2026-11", 1);

    expect(result).toEqual({ transactions: [], error: "network error" });
  });

  it("handles an empty month without an extra request", async () => {
    const { client, calls } = createFakeClient([{ data: [], error: null }]);

    const result = await fetchMonthTransactions(client, "user-1", "2026-02");

    expect(result).toEqual({ transactions: [], error: null });
    expect(calls.filter((call) => call[0] === "range")).toEqual([
      ["range", 0, 999],
    ]);
  });
});
