import { describe, expect, it } from "vitest";
import {
  getUsernameCooldown,
  MAX_MONTHLY_LIMIT,
  normalizeUsername,
  parseMonthlyLimitInput,
  validateUsername,
} from "./profile";

describe("normalizeUsername", () => {
  it("trims and lowercases input", () => {
    expect(normalizeUsername("  Subhan_01 ")).toBe("subhan_01");
  });
});

describe("validateUsername", () => {
  it("accepts valid usernames and normalizes them", () => {
    expect(validateUsername("subhan_01")).toEqual({
      valid: true,
      username: "subhan_01",
    });
    expect(validateUsername("  Subhan01 ")).toEqual({
      valid: true,
      username: "subhan01",
    });
    expect(validateUsername("abcd")).toEqual({ valid: true, username: "abcd" });
    expect(validateUsername("a".repeat(20))).toEqual({
      valid: true,
      username: "a".repeat(20),
    });
  });

  it("rejects empty input", () => {
    expect(validateUsername("   ")).toEqual({
      valid: false,
      message: "Username wajib diisi.",
    });
  });

  it("enforces length 4-20", () => {
    expect(validateUsername("abc").valid).toBe(false);
    expect(validateUsername("a".repeat(21)).valid).toBe(false);
  });

  it("rejects disallowed characters", () => {
    expect(validateUsername("subhan.01").valid).toBe(false);
    expect(validateUsername("subhan-01").valid).toBe(false);
    expect(validateUsername("subhan 01").valid).toBe(false);
    expect(validateUsername("@subhan01").valid).toBe(false);
  });

  it("requires a leading letter and alphanumeric ending", () => {
    expect(validateUsername("1subhan")).toEqual({
      valid: false,
      message: "Username harus diawali huruf.",
    });
    expect(validateUsername("_subhan")).toEqual({
      valid: false,
      message: "Username harus diawali huruf.",
    });
    expect(validateUsername("subhan_")).toEqual({
      valid: false,
      message: "Username harus diakhiri huruf atau angka.",
    });
  });

  it("rejects consecutive underscores", () => {
    expect(validateUsername("subhan__01")).toEqual({
      valid: false,
      message: "Username tidak boleh berisi dua garis bawah berturut-turut.",
    });
  });

  it("rejects reserved usernames", () => {
    expect(validateUsername("admin")).toEqual({
      valid: false,
      message: "Username ini tidak dapat digunakan.",
    });
    expect(validateUsername("PencatatKeuanganku")).toEqual({
      valid: false,
      message: "Username ini tidak dapat digunakan.",
    });
  });
});

describe("getUsernameCooldown", () => {
  const changedAt = "2026-12-30T10:00:00.000Z";

  it("is not locked without a previous change", () => {
    expect(getUsernameCooldown(null)).toEqual({
      locked: false,
      availableAt: null,
      daysRemaining: 0,
    });
  });

  it("is locked within seven days and reports remaining days", () => {
    const now = new Date("2026-12-30T10:00:00.000Z");
    const result = getUsernameCooldown(changedAt, now);

    expect(result.locked).toBe(true);
    expect(result.daysRemaining).toBe(7);
    expect(result.availableAt?.toISOString()).toBe("2027-01-06T10:00:00.000Z");
  });

  it("unlocks exactly at the seven-day boundary", () => {
    const now = new Date("2027-01-06T10:00:00.000Z");

    expect(getUsernameCooldown(changedAt, now)).toEqual({
      locked: false,
      availableAt: new Date("2027-01-06T10:00:00.000Z"),
      daysRemaining: 0,
    });
  });

  it("calculates partial remaining days by rounding up", () => {
    const now = new Date("2027-01-04T22:00:00.000Z");
    const result = getUsernameCooldown(changedAt, now);

    expect(result.locked).toBe(true);
    expect(result.daysRemaining).toBe(2);
  });

  it("ignores invalid timestamps", () => {
    expect(getUsernameCooldown("bukan-tanggal")).toEqual({
      locked: false,
      availableAt: null,
      daysRemaining: 0,
    });
  });
});

describe("parseMonthlyLimitInput", () => {
  it("accepts positive integer rupiah", () => {
    expect(parseMonthlyLimitInput("2000000")).toEqual({
      valid: true,
      amount: 2000000,
    });
    expect(parseMonthlyLimitInput(" 150000 ")).toEqual({
      valid: true,
      amount: 150000,
    });
    expect(parseMonthlyLimitInput(String(MAX_MONTHLY_LIMIT))).toEqual({
      valid: true,
      amount: MAX_MONTHLY_LIMIT,
    });
  });

  it("rejects empty, zero, negative, decimal, and oversized input", () => {
    expect(parseMonthlyLimitInput("").valid).toBe(false);
    expect(parseMonthlyLimitInput("0").valid).toBe(false);
    expect(parseMonthlyLimitInput("-1000").valid).toBe(false);
    expect(parseMonthlyLimitInput("1000.5").valid).toBe(false);
    expect(parseMonthlyLimitInput("abc").valid).toBe(false);
    expect(parseMonthlyLimitInput(String(MAX_MONTHLY_LIMIT + 1)).valid).toBe(
      false
    );
  });
});
