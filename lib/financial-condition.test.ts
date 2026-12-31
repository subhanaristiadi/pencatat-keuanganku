import { describe, expect, it } from "vitest";
import {
  evaluateFinancialCondition,
  formatConditionPercent,
} from "./financial-condition";

const base = {
  month: "2026-12",
  currentMonth: "2026-12",
  limit: 1000000,
};

describe("evaluateFinancialCondition", () => {
  it("returns belum_diatur when limit is missing or invalid", () => {
    expect(
      evaluateFinancialCondition({ ...base, expense: 0, limit: null }).status
    ).toBe("belum_diatur");
    expect(
      evaluateFinancialCondition({ ...base, expense: 0, limit: 0 }).status
    ).toBe("belum_diatur");
    expect(
      evaluateFinancialCondition({ ...base, expense: 0, limit: -5 }).status
    ).toBe("belum_diatur");
  });

  it("returns belum_berjalan for future months", () => {
    const result = evaluateFinancialCondition({
      ...base,
      month: "2027-01",
      currentMonth: "2026-12",
      expense: 0,
    });

    expect(result.status).toBe("belum_berjalan");
    expect(result.percentUsed).toBeNull();
    expect(result.remaining).toBeNull();
  });

  it("evaluates past and current months", () => {
    expect(
      evaluateFinancialCondition({
        ...base,
        month: "2026-11",
        expense: 500000,
      }).status
    ).toBe("aman");

    expect(
      evaluateFinancialCondition({
        ...base,
        month: "2026-12",
        expense: 500000,
      }).status
    ).toBe("aman");
  });

  it("returns aman below 80 percent", () => {
    const result = evaluateFinancialCondition({ ...base, expense: 799999 });

    expect(result).toEqual({
      status: "aman",
      label: "Aman",
      percentUsed: 79.9999,
      remaining: 200001,
    });
  });

  it("returns waspada at exactly 80 percent", () => {
    const result = evaluateFinancialCondition({ ...base, expense: 800000 });

    expect(result.status).toBe("waspada");
    expect(result.label).toBe("Waspada");
    expect(result.remaining).toBe(200000);
  });

  it("returns waspada at exactly 100 percent", () => {
    const result = evaluateFinancialCondition({ ...base, expense: 1000000 });

    expect(result.status).toBe("waspada");
    expect(result.remaining).toBe(0);
  });

  it("returns tidak_aman above 100 percent with negative remaining", () => {
    const result = evaluateFinancialCondition({ ...base, expense: 1000001 });

    expect(result.status).toBe("tidak_aman");
    expect(result.label).toBe("Tidak aman");
    expect(result.remaining).toBe(-1);
  });

  it("handles zero expense", () => {
    const result = evaluateFinancialCondition({ ...base, expense: 0 });

    expect(result.status).toBe("aman");
    expect(result.percentUsed).toBe(0);
    expect(result.remaining).toBe(1000000);
  });

  it("handles decimal amounts at the boundary", () => {
    const limit = 1000000;
    expect(
      evaluateFinancialCondition({
        ...base,
        limit,
        expense: 799999.99,
      }).status
    ).toBe("aman");
    expect(
      evaluateFinancialCondition({
        ...base,
        limit,
        expense: 800000.01,
      }).status
    ).toBe("waspada");
    expect(
      evaluateFinancialCondition({
        ...base,
        limit,
        expense: 1000000.01,
      }).status
    ).toBe("tidak_aman");
  });

  it("treats negative or invalid expense as zero", () => {
    expect(
      evaluateFinancialCondition({ ...base, expense: -100 }).status
    ).toBe("aman");
    expect(
      evaluateFinancialCondition({ ...base, expense: Number.NaN }).status
    ).toBe("aman");
  });
});

describe("formatConditionPercent", () => {
  it("formats percentages using Indonesian decimal separator", () => {
    expect(formatConditionPercent(0)).toBe("0%");
    expect(formatConditionPercent(80)).toBe("80%");
    expect(formatConditionPercent(100)).toBe("100%");
    expect(formatConditionPercent(79.9999)).toBe("79,9%");
    expect(formatConditionPercent(33.3333)).toBe("33,3%");
    expect(formatConditionPercent(125.55)).toBe("125,5%");
  });
});
