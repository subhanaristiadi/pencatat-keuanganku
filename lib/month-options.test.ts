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
  it("lists months from newest to oldest across the default range", () => {
    const options = buildMonthOptions("2026-12", "2026-12");

    expect(options[0]).toEqual({ value: "2027-12", label: "Desember 2027" });
    expect(options[12]).toEqual({ value: "2026-12", label: "Desember 2026" });
    expect(options).toHaveLength(7 * 12);
  });

  it("includes the selected year even when it is outside the default range", () => {
    const options = buildMonthOptions("2018-05", "2026-12");

    expect(options.some((option) => option.value === "2018-05")).toBe(true);
    expect(options.some((option) => option.label === "Mei 2018")).toBe(true);
    expect(options[options.length - 1]).toEqual({
      value: "2018-01",
      label: "Januari 2018",
    });
  });
});
