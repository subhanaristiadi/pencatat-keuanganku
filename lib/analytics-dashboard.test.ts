import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Transaction } from "./types";
import {
  buildAnalyticsDashboardData,
  buildAnalyticsDashboardHtml,
  DASHBOARD_PAYLOAD_TOKEN,
  serializeAnalyticsDashboardData,
} from "./analytics-dashboard";
import { getMonthDateRange } from "./month-transactions";

function transaction(
  overrides: Partial<Transaction> & Pick<Transaction, "tanggal" | "tipe" | "jumlah">
): Transaction {
  return {
    id: "tx-1",
    user_id: "user-1",
    deskripsi: "Transaksi uji",
    kategori: "Makanan",
    created_at: "2026-11-01T00:00:00Z",
    ...overrides,
  };
}

describe("buildAnalyticsDashboardData", () => {
  it("counts only the selected month and reconciles balance with opening balance", () => {
    const data = buildAnalyticsDashboardData({
      month: "2026-11",
      openingBalance: 709000,
      generatedAt: "2026-12-01T06:56:00.000Z",
      theme: "dark",
      transactions: [
        transaction({
          tanggal: "2026-11-01",
          tipe: "pemasukan",
          jumlah: 2150000,
          kategori: "Gaji",
          deskripsi: "Gaji bulanan",
        }),
        transaction({
          tanggal: "2026-11-02",
          tipe: "pengeluaran",
          jumlah: 600000,
          kategori: "Tagihan",
          deskripsi: "Uang kos",
        }),
        transaction({
          tanggal: "2026-11-02",
          tipe: "pengeluaran",
          jumlah: 50000,
          kategori: "Makanan",
          deskripsi: "Makan siang",
        }),
        transaction({
          tanggal: "2026-11-30",
          tipe: "pengeluaran",
          jumlah: 100000,
          kategori: "Belanja",
          deskripsi: "Belanja akhir bulan",
        }),
        transaction({
          tanggal: "2026-12-01",
          tipe: "pengeluaran",
          jumlah: 999999,
          kategori: "Belanja",
          deskripsi: "Di luar bulan",
        }),
        transaction({
          tanggal: "2026-10-31",
          tipe: "pemasukan",
          jumlah: 888888,
          kategori: "Lainnya",
          deskripsi: "Di luar bulan",
        }),
      ],
    });

    expect(data.monthName).toBe("November");
    expect(data.monthShort).toBe("Nov");
    expect(data.monthLabel).toBe("November 2026");
    expect(data.days).toBe(30);
    expect(data.theme).toBe("dark");
    expect(data.generatedAtLabel).toBe("1 Desember 2026 pukul 14.56 WITA");
    expect(data.transactionCount).toBe(4);
    expect(data.incomeCount).toBe(1);
    expect(data.expenseCount).toBe(3);
    expect(data.income).toBe(2150000);
    expect(data.expense).toBe(750000);
    expect(data.net).toBe(1400000);
    expect(data.balance).toBe(2109000);
    expect(data.daily).toHaveLength(30);
    expect(data.daily[0]).toMatchObject({
      day: 1,
      date: "2026-11-01",
      income: 2150000,
      expense: 0,
      count: 1,
      balance: 2859000,
    });
    expect(data.daily[1]).toMatchObject({
      day: 2,
      income: 0,
      expense: 650000,
      count: 2,
      balance: 2209000,
    });
    expect(data.daily[29]).toMatchObject({
      day: 30,
      expense: 100000,
      balance: 2109000,
    });
    expect(data.maxExpenseDay.day).toBe(2);
    expect(data.peakBalanceDay.day).toBe(1);
    expect(data.weeks).toHaveLength(5);
    expect(data.weeks[0]).toMatchObject({
      name: "M1",
      startDay: 1,
      endDay: 7,
      count: 3,
      income: 2150000,
      expense: 650000,
      net: 1500000,
    });
    expect(data.weeks[4]).toMatchObject({
      name: "M5",
      startDay: 29,
      endDay: 30,
      count: 1,
      expense: 100000,
      net: -100000,
    });
    expect(data.categories.expense.map((item) => item.category)).toEqual([
      "Tagihan",
      "Belanja",
      "Makanan",
    ]);
    expect(data.categories.expense[0].sharePct).toBeCloseTo(80, 6);
    expect(data.categories.income).toHaveLength(1);
    expect(data.categories.income[0].color).toBe("#0d9488");
    expect(data.topExpenses).toHaveLength(3);
    expect(data.topExpenses[0]).toMatchObject({
      description: "Uang kos",
      amount: 600000,
      category: "Tagihan",
    });
    expect(data.topExpenses[0].sharePct).toBeCloseTo(80, 6);
    expect(data.buckets[0].count).toBe(0);
    expect(data.buckets[1].count).toBe(0);
    expect(data.buckets[2].count).toBe(1);
    expect(data.buckets[3].count).toBe(1);
    expect(data.buckets[4].count).toBe(1);
  });

  it("handles February in leap and non-leap years", () => {
    const leap = buildAnalyticsDashboardData({
      month: "2024-02",
      openingBalance: 0,
      transactions: [],
      generatedAt: "2024-03-01T00:00:00.000Z",
    });
    const nonLeap = buildAnalyticsDashboardData({
      month: "2026-02",
      openingBalance: 0,
      transactions: [],
      generatedAt: "2026-03-01T00:00:00.000Z",
    });

    expect(leap.days).toBe(29);
    expect(leap.weeks).toHaveLength(5);
    expect(leap.weeks[4]).toMatchObject({ startDay: 29, endDay: 29 });
    expect(nonLeap.days).toBe(28);
    expect(nonLeap.weeks).toHaveLength(4);
    expect(nonLeap.weeks[3]).toMatchObject({ startDay: 22, endDay: 28 });
  });

  it("returns safe zero values for an empty month", () => {
    const data = buildAnalyticsDashboardData({
      month: "2026-04",
      openingBalance: 125000,
      transactions: [],
      generatedAt: "2026-05-01T00:00:00.000Z",
    });

    expect(data.transactionCount).toBe(0);
    expect(data.income).toBe(0);
    expect(data.expense).toBe(0);
    expect(data.net).toBe(0);
    expect(data.balance).toBe(125000);
    expect(data.savingsRatePct).toBe(0);
    expect(data.expenseToIncomePct).toBe(0);
    expect(data.balanceChangePct).toBe(0);
    expect(data.averageDailyExpense).toBe(0);
    expect(data.medianDailyExpense).toBe(0);
    expect(data.averageExpenseTransaction).toBe(0);
    expect(data.categories.income).toEqual([]);
    expect(data.categories.expense).toEqual([]);
    expect(data.topExpenses).toEqual([]);
    expect(data.weeks).toHaveLength(5);
    expect(data.daily).toHaveLength(30);
    expect(data.daily.every((point) => point.balance === 125000)).toBe(true);
    expect(JSON.stringify(data)).not.toContain("null");
    expect(Number.isNaN(data.savingsRatePct)).toBe(false);
  });

  it("supports negative balances and months without income", () => {
    const data = buildAnalyticsDashboardData({
      month: "2026-01",
      openingBalance: -100000,
      generatedAt: "2026-02-01T00:00:00.000Z",
      transactions: [
        transaction({
          tanggal: "2026-01-05",
          tipe: "pengeluaran",
          jumlah: 50000,
          kategori: "Makanan",
          deskripsi: "Makan siang",
        }),
      ],
    });

    expect(data.days).toBe(31);
    expect(data.income).toBe(0);
    expect(data.expense).toBe(50000);
    expect(data.net).toBe(-50000);
    expect(data.balance).toBe(-150000);
    expect(data.daily[4].balance).toBe(-150000);
    expect(data.balanceChangePct).toBeCloseTo(-50, 6);
    expect(data.savingsRatePct).toBe(0);
    expect(data.topExpenses).toHaveLength(1);
  });
});

describe("buildAnalyticsDashboardHtml", () => {
  const template = fs.readFileSync(
    path.resolve(process.cwd(), "public/analytics-dashboard-template.html"),
    "utf8"
  );

  it("keeps exactly one payload placeholder in the template", () => {
    expect(template.split(DASHBOARD_PAYLOAD_TOKEN)).toHaveLength(2);
  });

  it("injects data without allowing a transaction description to close the script tag", () => {
    const payload = "</script><script>alert('x')</script> & $& $'";
    const data = buildAnalyticsDashboardData({
      month: "2026-11",
      openingBalance: 0,
      generatedAt: "2026-12-01T00:00:00.000Z",
      transactions: [
        transaction({
          tanggal: "2026-11-03",
          tipe: "pengeluaran",
          jumlah: 25000,
          deskripsi: payload,
        }),
      ],
    });

    const html = buildAnalyticsDashboardHtml(template, data);

    expect(html).not.toContain(DASHBOARD_PAYLOAD_TOKEN);
    expect(html).not.toContain("</script><script>alert('x')</script>");
    expect(html).toContain("\\u003c/script>");
    expect(html).toContain("$&");
    expect(html).toContain("$'");

    const serialized = html.match(/window\.__DASHBOARD_DATA__ = (.*?);\r?\n/);
    expect(serialized).not.toBeNull();
    const parsed = JSON.parse(serialized![1]);
    expect(parsed.transactions[0].description).toBe(payload);
    expect(parsed.income).toBe(0);
    expect(parsed.expense).toBe(25000);
  });

  it("throws when the template has no payload placeholder", () => {
    expect(() => buildAnalyticsDashboardHtml("<html></html>", {} as never)).toThrow(
      "Template dashboard tidak memiliki penanda payload."
    );
  });

  it("serializes payloads as parseable JSON", () => {
    const data = buildAnalyticsDashboardData({
      month: "2026-11",
      openingBalance: 1000,
      transactions: [],
      generatedAt: "2026-12-01T00:00:00.000Z",
    });
    const parsed = JSON.parse(serializeAnalyticsDashboardData(data));
    expect(parsed.month).toBe("2026-11");
  });
});

describe("getMonthDateRange", () => {
  it("handles December rollover", () => {
    expect(getMonthDateRange("2026-12")).toEqual({
      startDate: "2026-12-01",
      endDate: "2027-01-01",
    });
  });

  it("handles a regular month", () => {
    expect(getMonthDateRange("2026-02")).toEqual({
      startDate: "2026-02-01",
      endDate: "2026-03-01",
    });
  });
});
