import { describe, expect, it } from "vitest";
import { buildMonthOptions, formatMonthLabel } from "./month-options";

describe("formatMonthLabel", () => {
  it("formats a YYYY-MM month as an Indonesian month and year", () => {
    expect(formatMonthLabel("2026-12")).toBe("Desember 2026");
    expect(formatMonthLabel("2026-01")).toBe("Januari 2026");
  });

  it("returns the input when the month is invalid", () => {
    expect(formatMonthLabel("2026-13")).toBe("2026-13");
    expect(formatMonthLabel("")).toBe("");
  });
});

describe("buildMonthOptions", () => {
  it("starts the list at January 2026 and runs through next year", () => {
    const options = buildMonthOptions("2026-12", "2026-12");

    expect(options[0]).toEqual({ value: "2027-12", label: "Desember 2027" });
    expect(options[12]).toEqual({ value: "2026-12", label: "Desember 2026" });
    expect(options).toHaveLength(2 * 12);
    expect(options[options.length - 1]).toEqual({
      value: "2026-01",
      label: "Januari 2026",
    });
  });

  it("includes a selected year beyond the next year", () => {
    const options = buildMonthOptions("2028-05", "2026-12");

    expect(options[0]).toEqual({ value: "2028-12", label: "Desember 2028" });
    expect(options.some((option) => option.value === "2028-05")).toBe(true);
    expect(options[options.length - 1]?.value).toBe("2026-01");
  });
});
