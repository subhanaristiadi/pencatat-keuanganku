import { describe, expect, it } from "vitest";
import type { Transaction } from "./types";
import {
  buildMonthlyReportFiles,
  buildMonthlyReportXlsx,
  buildReportSheet,
  createXlsx,
} from "./monthly-report-xlsx";

const transaction: Transaction = {
  id: "tx-1",
  user_id: "user-1",
  tanggal: "2026-12-29",
  tipe: "pengeluaran",
  jumlah: 31000,
  deskripsi: "Belanja di alfamart & minimarket",
  kategori: "Belanja",
  created_at: "2026-12-29T10:00:00Z",
};

const input = {
  month: "2026-12",
  openingBalance: 520000,
  income: 3220000,
  expense: 3384690,
  balance: 355310,
  transactions: [transaction],
};

describe("buildReportSheet", () => {
  it("merges the title, subtitle and transaction section header across all columns", () => {
    const sheet = buildReportSheet(input);
    expect(sheet.merges).toEqual(["A1:E1", "A2:E2", "A10:E10"]);
    expect(sheet.rows).toHaveLength(12);
    expect(sheet.rows[0].cells[0].value).toBe("Laporan Keuangan Bulanan");
    expect(sheet.rows[1].cells[0].value).toBe("Bulan Desember 2026");
    expect(sheet.rows[9].cells[0].value).toBe("DAFTAR TRANSAKSI");
  });

  it("applies table styles to summary rows, headers and transaction rows", () => {
    const sheet = buildReportSheet(input);
    // Row 4 summary headers
    expect(sheet.rows[3].cells.map((cell) => cell.style)).toEqual([4, 4]);
    // Rows 5-8 summary labels and amounts
    expect(sheet.rows[4].cells).toEqual([
      { value: "Saldo awal", style: 5 },
      { value: 520000, style: 7 },
    ]);
    // Row 11 transaction table headers
    expect(sheet.rows[10].cells.map((cell) => cell.value)).toEqual([
      "Tanggal",
      "Tipe",
      "Jumlah (Rp)",
      "Deskripsi",
      "Kategori",
    ]);
    expect(sheet.rows[10].cells.every((cell) => cell.style === 4)).toBe(true);
    // Row 12 transaction row: date, type, amount, description, category
    expect(sheet.rows[11].cells.map((cell) => cell.style)).toEqual([
      6, 6, 7, 5, 6,
    ]);
  });
});

describe("buildMonthlyReportFiles", () => {
  it("includes styles part, borders, number format and column widths", () => {
    const files = buildMonthlyReportFiles(input);
    const byName = new Map(files.map((file) => [file.name, file.content]));

    expect(byName.get("[Content_Types].xml")).toContain(
      'PartName="/xl/styles.xml"'
    );
    expect(byName.get("xl/_rels/workbook.xml.rels")).toContain(
      'Target="styles.xml"'
    );

    const styles = byName.get("xl/styles.xml") ?? "";
    expect(styles).toContain('<border>');
    expect(styles).toContain('style="thin"');
    expect(styles).toContain('formatCode="#,##0"');
    expect(styles).toContain('patternType="solid"');

    const sheet = byName.get("xl/worksheets/sheet1.xml") ?? "";
    expect(sheet).toContain('<cols>');
    expect(sheet).toContain('<col min="1" max="1" width="22" customWidth="1"/>');
    expect(sheet).toContain('<col min="4" max="4" width="34" customWidth="1"/>');
    expect(sheet).toContain('<mergeCells count="3">');
    expect(sheet).toContain('<mergeCell ref="A1:E1"/>');
    expect(sheet).toContain('<mergeCell ref="A2:E2"/>');
    expect(sheet).toContain('<mergeCell ref="A10:E10"/>');
    expect(sheet).toContain('<row r="1" ht="26" customHeight="1">');
    expect(sheet).toContain('<c r="A1" s="1" t="inlineStr">');
    expect(sheet).toContain('<c r="B1" s="1"/>');
    expect(sheet).toContain(
      '<c r="C12" s="7"><v>31000</v></c>'
    );
    expect(sheet).toContain("Belanja di alfamart &amp; minimarket");
  });

  it("keeps the transaction table header when there are no transactions", () => {
    const files = buildMonthlyReportFiles({ ...input, transactions: [] });
    const sheet = files.find((file) => file.name === "xl/worksheets/sheet1.xml")?.content;
    expect(sheet).toContain('<c r="A11" s="4" t="inlineStr">');
    expect(sheet).not.toContain('<row r="12"');
  });
});

describe("buildMonthlyReportXlsx", () => {
  it("returns a non-empty xlsx blob", async () => {
    const blob = buildMonthlyReportXlsx(input);
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(createXlsx(buildMonthlyReportFiles(input)).size).toBe(blob.size);
  });
});
