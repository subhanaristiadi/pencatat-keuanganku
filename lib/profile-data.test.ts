import { describe, expect, it } from "vitest";
import { parseProfileRow } from "./profile-data";

describe("parseProfileRow", () => {
  it("parses numeric strings and null values", () => {
    expect(
      parseProfileRow({
        user_id: "user-1",
        username: "subhan_01",
        monthly_limit: "2500000.00",
        username_changed_at: "2026-12-30T10:00:00.000Z",
      })
    ).toEqual({
      userId: "user-1",
      username: "subhan_01",
      monthlyLimit: 2500000,
      usernameChangedAt: "2026-12-30T10:00:00.000Z",
    });
  });

  it("keeps null username and limit", () => {
    expect(
      parseProfileRow({
        user_id: "user-1",
        username: null,
        monthly_limit: null,
        username_changed_at: null,
      })
    ).toEqual({
      userId: "user-1",
      username: null,
      monthlyLimit: null,
      usernameChangedAt: null,
    });
  });

  it("treats non-finite limits as null", () => {
    expect(
      parseProfileRow({
        user_id: "user-1",
        username: "subhan_01",
        monthly_limit: "not-a-number",
        username_changed_at: null,
      }).monthlyLimit
    ).toBeNull();
  });
});
