import { describe, expect, it } from "vitest";
import { classifyTransaction, parseAmount, parseTransactionText } from "./parse";

function expectTransaction(input: string) {
  const result = parseTransactionText(input);
  if (!result.ok) {
    throw new Error(`Expected "${input}" to parse, got ${result.code}: ${result.message}`);
  }
  return result.transaction;
}

describe("parseAmount", () => {
  it.each([
    ["30", "rb", 30_000],
    ["30", "ribu", 30_000],
    ["30", "k", 30_000],
    ["30.000", undefined, 30_000],
    ["1,5", "jt", 1_500_000],
    ["2", "juta", 2_000_000],
    ["1.500", "jt", 1_500_000_000],
    ["1,5", "rb", 1_500],
  ])("parses %s %s", (numberText, unit, expected) => {
    expect(parseAmount(numberText, unit)).toBe(expected);
  });

  it.each(["0", "-", "1.50.000", "30,00,00", "1,5"])("rejects invalid token %s", (token) => {
    expect(parseAmount(token)).toBeNull();
  });

  it("rejects amounts above the numeric(14,2) limit", () => {
    expect(parseAmount("1000000000000")).toBeNull();
  });
});

describe("parseTransactionText", () => {
  it("parses the primary Alfamart example", () => {
    expect(expectTransaction("belanja di alfamart 30rb")).toEqual({
      tipe: "pengeluaran",
      jumlah: 30_000,
      deskripsi: "belanja di alfamart",
      kategori: "Belanja",
    });
  });

  it.each([
    ["beli kopi 25rb", "pengeluaran", 25_000, "Makanan"],
    ["isi bensin 100 ribu", "pengeluaran", 100_000, "Transport"],
    ["bayar listrik 350rb", "pengeluaran", 350_000, "Tagihan"],
    ["beli baju 200rb", "pengeluaran", 200_000, "Belanja"],
    ["gaji masuk 5 juta", "pemasukan", 5_000_000, "Gaji"],
    ["dapat bonus 500rb", "pemasukan", 500_000, "Lainnya"],
    ["uang dari mama 300rb", "pemasukan", 300_000, "Lainnya"],
  ] as const)("classifies legacy example %s", (input, tipe, jumlah, kategori) => {
    const result = expectTransaction(input);
    expect(result.tipe).toBe(tipe);
    expect(result.jumlah).toBe(jumlah);
    expect(result.kategori).toBe(kategori);
  });

  it.each([
    ["makan siang 25rb", "Makanan", "pengeluaran"],
    ["gofood ayam geprek 35rb", "Makanan", "pengeluaran"],
    ["gojek ke kantor 18rb", "Transport", "pengeluaran"],
    ["parkir mall 5rb", "Transport", "pengeluaran"],
    ["beli pulsa 50rb", "Tagihan", "pengeluaran"],
    ["internet bulanan 300rb", "Tagihan", "pengeluaran"],
    ["bayar gaji karyawan 2jt", "Lainnya", "pengeluaran"],
    ["jual motor 5jt", "Lainnya", "pemasukan"],
    ["beli air mineral 5rb", "Makanan", "pengeluaran"],
  ] as const)("classifies %s as %s (%s)", (input, kategori, tipe) => {
    const result = expectTransaction(input);
    expect(result.kategori).toBe(kategori);
    expect(result.tipe).toBe(tipe);
  });

  it.each([
    ["beli kopi Rp 25.000", 25_000, "beli kopi"],
    ["beli kopi Rp25.000", 25_000, "beli kopi"],
    ["beli kopi 25.000", 25_000, "beli kopi"],
    ["beli kopi 25k", 25_000, "beli kopi"],
    ["beli kopi 25 ribu", 25_000, "beli kopi"],
    ["kopi 1,5jt", 1_500_000, "kopi"],
    ["kopi 1.5jt", 1_500_000, "kopi"],
    ["kopi 1,5 juta", 1_500_000, "kopi"],
  ] as const)("normalizes amount format in %s", (input, jumlah, deskripsi) => {
    const result = expectTransaction(input);
    expect(result.jumlah).toBe(jumlah);
    expect(result.deskripsi).toBe(deskripsi);
  });

  it("preserves the description without the amount", () => {
    expect(expectTransaction("  Belanja   di Alfamart   30rb  ").deskripsi).toBe(
      "Belanja di Alfamart"
    );
  });

  it("asks for an amount when none is present", () => {
    const result = parseTransactionText("belanja di alfamart");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("missing_amount");
  });

  it("asks for clarification when multiple amounts are present", () => {
    const result = parseTransactionText("beli 2 kopi 30rb");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("ambiguous_amount");
  });

  it("rejects zero and invalid amounts", () => {
    for (const input of ["belanja 0", "belanja 30,00,00", "belanja 999999999999999"]) {
      const result = parseTransactionText(input);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe("invalid_amount");
    }
  });

  it("asks for a description when only an amount is sent", () => {
    const result = parseTransactionText("30000");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("invalid_description");
  });

  it("rejects descriptions longer than 500 characters", () => {
    const result = parseTransactionText(`${"x".repeat(501)} 30rb`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("invalid_description");
  });
});

describe("classifyTransaction", () => {
  it("defaults unknown descriptions to Lainnya/pengeluaran", () => {
    expect(classifyTransaction("sesuatu yang tidak dikenal")).toEqual({
      tipe: "pengeluaran",
      kategori: "Lainnya",
    });
  });

  it("does not match keywords inside other words", () => {
    expect(classifyTransaction("makanan").kategori).toBe("Makanan");
    expect(classifyTransaction("restoran").kategori).toBe("Makanan");
    // "gofood" is food, not generic transport.
    expect(classifyTransaction("gofood").kategori).toBe("Makanan");
  });
});
