import { describe, expect, it } from "vitest";
import {
  formatDailyReminderMessage,
  LINK_SUCCESS_MESSAGE,
  witaDateFromMilliseconds,
  witaDateFromUnixSeconds,
} from "./messages";

describe("WITA date helpers", () => {
  it("uses the WITA calendar date after UTC midnight", () => {
    const utcLateEvening = Date.UTC(2026, 11, 31, 16, 30);
    expect(witaDateFromMilliseconds(utcLateEvening)).toBe("2027-01-01");
  });

  it("keeps the same date just before WITA midnight", () => {
    const utcAfternoon = Date.UTC(2026, 11, 31, 15, 59);
    expect(witaDateFromMilliseconds(utcAfternoon)).toBe("2026-12-31");
  });

  it("converts Telegram Unix seconds using the same WITA date", () => {
    const unixSeconds = Date.UTC(2026, 11, 31, 16, 30) / 1000;
    expect(witaDateFromUnixSeconds(unixSeconds)).toBe("2027-01-01");
  });
});

describe("formatDailyReminderMessage", () => {
  it("nudges users who have not recorded a transaction today", () => {
    const message = formatDailyReminderMessage(0);
    expect(message.kind).toBe("nudge");
    expect(message.text).toContain("Pengingat harian");
    expect(message.text).toContain("Belum ada catatan keuangan hari ini");
    expect(message.text).toContain("Contoh: kopi 20rb atau gaji 5jt");
  });

  it("thanks users who already recorded transactions and includes the count", () => {
    const message = formatDailyReminderMessage(3);
    expect(message.kind).toBe("thanks");
    expect(message.text).toContain("Terima kasih sudah mencatat keuangan hari ini");
    expect(message.text).toContain("3 transaksi sudah tercatat");
  });

  it("handles one transaction, decimals, and invalid counts safely", () => {
    expect(formatDailyReminderMessage(1).text).toContain("1 transaksi sudah tercatat");
    expect(formatDailyReminderMessage(2.9).text).toContain("2 transaksi sudah tercatat");
    expect(formatDailyReminderMessage(-4).kind).toBe("nudge");
    expect(formatDailyReminderMessage(Number.NaN).kind).toBe("nudge");
  });

  it("discloses the daily reminder when Telegram linking succeeds", () => {
    expect(LINK_SUCCESS_MESSAGE).toContain("pengingat harian");
    expect(LINK_SUCCESS_MESSAGE).toContain("18.00 WITA");
  });
});
