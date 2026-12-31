import { describe, expect, it } from "vitest";
import { parseLoginIdentifier } from "./login-identifier";

describe("parseLoginIdentifier", () => {
  it("recognizes email addresses", () => {
    expect(parseLoginIdentifier("pengguna@example.com")).toEqual({
      kind: "email",
      email: "pengguna@example.com",
    });
    expect(parseLoginIdentifier("  pengguna@example.com  ")).toEqual({
      kind: "email",
      email: "pengguna@example.com",
    });
  });

  it("rejects malformed emails", () => {
    expect(parseLoginIdentifier("pengguna@example")).toEqual({
      kind: "invalid",
      message: "Format email tidak valid.",
    });
    expect(parseLoginIdentifier("pengguna @example.com")).toEqual({
      kind: "invalid",
      message: "Format email tidak valid.",
    });
  });

  it("recognizes usernames and normalizes them", () => {
    expect(parseLoginIdentifier("subhan_01")).toEqual({
      kind: "username",
      username: "subhan_01",
    });
    expect(parseLoginIdentifier("  Subhan_01  ")).toEqual({
      kind: "username",
      username: "subhan_01",
    });
  });

  it("accepts a leading @ for usernames", () => {
    expect(parseLoginIdentifier("@Subhan_01")).toEqual({
      kind: "username",
      username: "subhan_01",
    });
  });

  it("rejects empty input", () => {
    expect(parseLoginIdentifier("   ")).toEqual({
      kind: "invalid",
      message: "Email atau username wajib diisi.",
    });
  });

  it("rejects usernames that break the username rules", () => {
    expect(parseLoginIdentifier("ab").kind).toBe("invalid");
    expect(parseLoginIdentifier("admin").kind).toBe("invalid");
    expect(parseLoginIdentifier("subhan-01").kind).toBe("invalid");
    expect(parseLoginIdentifier("@").kind).toBe("invalid");
  });
});
