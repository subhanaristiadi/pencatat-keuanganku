import { describe, expect, it } from "vitest";
import {
  normalizeAppUrl,
  resolveAppUrl,
  retryDelayFor,
  runDailyTelegramReminders,
  type ClaimReminderInput,
  type LinkedTelegramAccount,
  type ReminderStore,
  type TelegramReminderSendResult,
} from "./reminder-core";
import type { DailyReminderKind } from "./messages";

type DeliveryRow = {
  reminderDate: string;
  kind: DailyReminderKind;
  transactionCount: number;
  status: "sending" | "sent" | "failed";
  errorCode?: string;
  sentAt?: string;
};

class MemoryStore implements ReminderStore {
  links = new Map<string, string>();
  transactions = new Map<string, number>();
  deliveries = new Map<string, DeliveryRow>();
  claimCalls: ClaimReminderInput[] = [];
  cleanupCutoffs: string[] = [];

  constructor(links: Record<string, string> = {}) {
    for (const [userId, chatId] of Object.entries(links)) {
      this.links.set(userId, chatId);
    }
  }

  key(userId: string, reminderDate: string): string {
    return `${userId}|${reminderDate}`;
  }

  async listLinkedAccounts(): Promise<LinkedTelegramAccount[]> {
    return [...this.links.entries()].map(([userId, chatId]) => ({ userId, chatId }));
  }

  async countTransactions(userId: string): Promise<number> {
    return this.transactions.get(userId) ?? 0;
  }

  async claimDelivery(input: ClaimReminderInput): Promise<boolean> {
    this.claimCalls.push(input);
    const key = this.key(input.userId, input.reminderDate);
    const existing = this.deliveries.get(key);
    if (existing && existing.status !== "failed") return false;

    this.deliveries.set(key, {
      reminderDate: input.reminderDate,
      kind: input.kind,
      transactionCount: input.transactionCount,
      status: "sending",
    });
    return true;
  }

  async findLinkedChatId(userId: string): Promise<string | null> {
    return this.links.get(userId) ?? null;
  }

  async releaseClaim(userId: string, reminderDate: string): Promise<void> {
    const key = this.key(userId, reminderDate);
    if (this.deliveries.get(key)?.status === "sending") {
      this.deliveries.delete(key);
    }
  }

  async markSent(userId: string, reminderDate: string, sentAt: string): Promise<void> {
    const row = this.deliveries.get(this.key(userId, reminderDate));
    if (row) {
      row.status = "sent";
      row.sentAt = sentAt;
      row.errorCode = undefined;
    }
  }

  async markFailed(userId: string, reminderDate: string, errorCode: string): Promise<void> {
    const row = this.deliveries.get(this.key(userId, reminderDate));
    if (row) {
      row.status = "failed";
      row.errorCode = errorCode;
    }
  }

  async deleteDeliveriesBefore(reminderDate: string): Promise<void> {
    this.cleanupCutoffs.push(reminderDate);
    for (const [key, row] of this.deliveries) {
      if (row.reminderDate < reminderDate) this.deliveries.delete(key);
    }
  }
}

type SentMessage = {
  chatId: string;
  text: string;
  buttonUrl: string;
};

const APP_URL = "https://pencatat.test";
const NOW = new Date("2026-12-31T10:05:00.000Z"); // 18:05 WITA

function okSender(sent: SentMessage[]) {
  return async (
    chatId: string,
    text: string,
    buttonUrl: string
  ): Promise<TelegramReminderSendResult> => {
    sent.push({ chatId, text, buttonUrl });
    return { ok: true, retryable: false };
  };
}

describe("runDailyTelegramReminders", () => {
  it("sends one message per linked account with copy based on today's transactions", async () => {
    const store = new MemoryStore({ "user-a": "chat-a", "user-b": "chat-b" });
    store.transactions.set("user-b", 2);
    const sent: SentMessage[] = [];

    const summary = await runDailyTelegramReminders({
      store,
      sendMessage: okSender(sent),
      appUrl: APP_URL,
      now: NOW,
      sleep: async () => {},
      logError: () => {},
    });

    expect(summary).toEqual({
      reminderDate: "2026-12-31",
      linked: 2,
      sent: 2,
      skipped: 0,
      failed: 0,
    });
    expect(sent).toHaveLength(2);
    expect(sent.every((item) => item.buttonUrl === "https://pencatat.test/")).toBe(true);

    const byChat = new Map(sent.map((item) => [item.chatId, item]));
    expect(byChat.get("chat-a")?.text).toContain("Belum ada catatan keuangan hari ini");
    expect(byChat.get("chat-b")?.text).toContain("Terima kasih sudah mencatat");
    expect(byChat.get("chat-b")?.text).toContain("2 transaksi sudah tercatat");
    expect(store.deliveries.get("user-a|2026-12-31")?.kind).toBe("nudge");
    expect(store.deliveries.get("user-b|2026-12-31")?.kind).toBe("thanks");
    expect(store.cleanupCutoffs).toEqual(["2026-10-02"]);
  });

  it("does not send a second reminder on the same WITA date", async () => {
    const store = new MemoryStore({ "user-a": "chat-a" });
    const sent: SentMessage[] = [];

    await runDailyTelegramReminders({
      store,
      sendMessage: okSender(sent),
      appUrl: APP_URL,
      now: NOW,
      sleep: async () => {},
      logError: () => {},
    });
    const second = await runDailyTelegramReminders({
      store,
      sendMessage: okSender(sent),
      appUrl: APP_URL,
      now: new Date("2026-12-31T14:00:00.000Z"),
      sleep: async () => {},
      logError: () => {},
    });

    expect(sent).toHaveLength(1);
    expect(second).toEqual({
      reminderDate: "2026-12-31",
      linked: 1,
      sent: 0,
      skipped: 1,
      failed: 0,
    });
  });

  it("retries a transient Telegram failure once in the same run", async () => {
    const store = new MemoryStore({ "user-a": "chat-a" });
    const waits: number[] = [];
    let calls = 0;

    const summary = await runDailyTelegramReminders({
      store,
      appUrl: APP_URL,
      now: NOW,
      sleep: async (milliseconds) => {
        waits.push(milliseconds);
      },
      logError: () => {},
      sendMessage: async () => {
        calls += 1;
        return calls === 1
          ? { ok: false, retryable: true, errorCode: 500 }
          : { ok: true, retryable: false };
      },
    });

    expect(summary.sent).toBe(1);
    expect(calls).toBe(2);
    expect(waits).toEqual([300]);
    expect(store.deliveries.get("user-a|2026-12-31")?.status).toBe("sent");
  });

  it("records a non-retryable failure without retrying", async () => {
    const store = new MemoryStore({ "user-a": "chat-a" });
    let calls = 0;

    const summary = await runDailyTelegramReminders({
      store,
      appUrl: APP_URL,
      now: NOW,
      sleep: async () => {},
      logError: () => {},
      sendMessage: async () => {
        calls += 1;
        return { ok: false, retryable: false, errorCode: 403 };
      },
    });

    expect(summary.failed).toBe(1);
    expect(calls).toBe(1);
    expect(store.deliveries.get("user-a|2026-12-31")).toMatchObject({
      status: "failed",
      errorCode: "TG_403",
    });
  });

  it("does not stall the batch for a long retry_after", async () => {
    const store = new MemoryStore({ "user-a": "chat-a" });
    const waits: number[] = [];
    let calls = 0;

    const summary = await runDailyTelegramReminders({
      store,
      appUrl: APP_URL,
      now: NOW,
      sleep: async (milliseconds) => {
        waits.push(milliseconds);
      },
      logError: () => {},
      sendMessage: async () => {
        calls += 1;
        return {
          ok: false,
          retryable: true,
          errorCode: 429,
          retryAfterSeconds: 10,
        };
      },
    });

    expect(summary.failed).toBe(1);
    expect(calls).toBe(1);
    expect(waits).toEqual([]);
    expect(store.deliveries.get("user-a|2026-12-31")?.errorCode).toBe("TG_429");
  });

  it("retries a failed user on a later run the same day without resending successful users", async () => {
    const store = new MemoryStore({ "user-a": "chat-a", "user-b": "chat-b" });
    const sent: SentMessage[] = [];
    let allowUserB = false;

    const sendMessage = async (
      chatId: string,
      text: string,
      buttonUrl: string
    ): Promise<TelegramReminderSendResult> => {
      if (chatId !== "chat-b" || !allowUserB) {
        return { ok: false, retryable: false, errorCode: 400 };
      }
      sent.push({ chatId, text, buttonUrl });
      return { ok: true, retryable: false };
    };

    const first = await runDailyTelegramReminders({
      store,
      sendMessage,
      appUrl: APP_URL,
      now: NOW,
      sleep: async () => {},
      logError: () => {},
    });
    expect(first.failed).toBe(2);
    expect(sent).toHaveLength(0);

    allowUserB = true;
    const second = await runDailyTelegramReminders({
      store,
      sendMessage: async (chatId, text, buttonUrl) => {
        if (chatId === "chat-a") {
          sent.push({ chatId, text, buttonUrl });
          return { ok: true, retryable: false };
        }
        return sendMessage(chatId, text, buttonUrl);
      },
      appUrl: APP_URL,
      now: NOW,
      sleep: async () => {},
      logError: () => {},
    });

    expect(second.sent).toBe(2);
    expect(sent.map((item) => item.chatId).sort()).toEqual(["chat-a", "chat-b"]);
  });

  it("skips a user who unlinked after the account list was loaded", async () => {
    class UnlinkOnClaimStore extends MemoryStore {
      override async claimDelivery(input: ClaimReminderInput): Promise<boolean> {
        const claimed = await super.claimDelivery(input);
        this.links.delete(input.userId);
        return claimed;
      }
    }

    const store = new UnlinkOnClaimStore({ "user-a": "chat-a" });
    let calls = 0;

    const summary = await runDailyTelegramReminders({
      store,
      appUrl: APP_URL,
      now: NOW,
      sleep: async () => {},
      logError: () => {},
      sendMessage: async () => {
        calls += 1;
        return { ok: true, retryable: false };
      },
    });

    expect(summary.skipped).toBe(1);
    expect(calls).toBe(0);
    expect(store.deliveries.size).toBe(0);
  });

  it("uses the WITA date after UTC midnight", async () => {
    const store = new MemoryStore({ "user-a": "chat-a" });
    const sent: SentMessage[] = [];

    const summary = await runDailyTelegramReminders({
      store,
      sendMessage: okSender(sent),
      appUrl: APP_URL,
      now: new Date("2026-12-31T16:30:00.000Z"), // 00:30 WITA on 1 Jan 2027
      sleep: async () => {},
      logError: () => {},
    });

    expect(summary.reminderDate).toBe("2027-01-01");
    expect(store.claimCalls[0]?.reminderDate).toBe("2027-01-01");
    expect(store.deliveries.has("user-a|2027-01-01")).toBe(true);
  });
});

describe("retryDelayFor", () => {
  it("returns null for success, non-retryable errors, and the last attempt", () => {
    expect(retryDelayFor({ ok: true, retryable: false }, 0)).toBeNull();
    expect(retryDelayFor({ ok: false, retryable: false }, 0)).toBeNull();
    expect(retryDelayFor({ ok: false, retryable: true }, 1)).toBeNull();
  });

  it("uses a short default delay and respects a small retry_after", () => {
    expect(retryDelayFor({ ok: false, retryable: true }, 0)).toBe(300);
    expect(
      retryDelayFor({ ok: false, retryable: true, retryAfterSeconds: 1 }, 0)
    ).toBe(1_000);
    expect(
      retryDelayFor({ ok: false, retryable: true, retryAfterSeconds: 0 }, 0)
    ).toBe(300);
  });

  it("does not retry when Telegram asks for a long wait", () => {
    expect(
      retryDelayFor({ ok: false, retryable: true, retryAfterSeconds: 3 }, 0)
    ).toBeNull();
  });
});

describe("app URL helpers", () => {
  it("normalizes to the app root with a trailing slash", () => {
    expect(normalizeAppUrl("https://pencatat.test/dashboard?x=1")).toBe(
      "https://pencatat.test/"
    );
  });

  it("rejects non-http protocols", () => {
    expect(() => normalizeAppUrl("javascript:alert(1)")).toThrow();
  });

  it("prefers the stable Vercel production host and falls back to the request origin", () => {
    expect(
      resolveAppUrl(
        "https://preview-abc.vercel.app/api/cron/telegram-reminder",
        "pencatat-keuanganku.vercel.app"
      )
    ).toBe("https://pencatat-keuanganku.vercel.app/");
    expect(
      resolveAppUrl("http://localhost:3000/api/cron/telegram-reminder", "")
    ).toBe("http://localhost:3000/");
  });
});
