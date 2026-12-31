import {
  formatDailyReminderMessage,
  witaDateFromMilliseconds,
  type DailyReminderKind,
} from "./messages";

export const REMINDER_RETENTION_DAYS = 90;

const MAX_SEND_ATTEMPTS = 2;
const MAX_RETRY_AFTER_MS = 2_000;
const DEFAULT_RETRY_DELAY_MS = 300;
const DEFAULT_CONCURRENCY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export type TelegramReminderSendResult = {
  ok: boolean;
  errorCode?: number;
  retryable: boolean;
  retryAfterSeconds?: number;
};

export type LinkedTelegramAccount = {
  userId: string;
  chatId: string;
};

export type ClaimReminderInput = {
  userId: string;
  reminderDate: string;
  kind: DailyReminderKind;
  transactionCount: number;
};

export type ReminderStore = {
  listLinkedAccounts(): Promise<LinkedTelegramAccount[]>;
  countTransactions(userId: string, reminderDate: string): Promise<number>;
  claimDelivery(input: ClaimReminderInput): Promise<boolean>;
  findLinkedChatId(userId: string): Promise<string | null>;
  releaseClaim(userId: string, reminderDate: string): Promise<void>;
  markSent(userId: string, reminderDate: string, sentAt: string): Promise<void>;
  markFailed(userId: string, reminderDate: string, errorCode: string): Promise<void>;
  deleteDeliveriesBefore(reminderDate: string): Promise<void>;
};

export type DailyReminderSummary = {
  reminderDate: string;
  linked: number;
  sent: number;
  skipped: number;
  failed: number;
};

export type RunDailyRemindersOptions = {
  store: ReminderStore;
  sendMessage: (
    chatId: string,
    text: string,
    buttonUrl: string
  ) => Promise<TelegramReminderSendResult>;
  appUrl: string;
  now?: Date;
  concurrency?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  logError?: (context: string, code: string) => void;
};

function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function defaultLogError(context: string, code: string): void {
  console.error(`[telegram] ${context}`, code);
}

/**
 * Returns a normalized app root URL (with trailing slash) or throws when the
 * value is not an absolute http(s) URL.
 */
export function normalizeAppUrl(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsupported app URL protocol");
  }
  return new URL("/", url.origin).toString();
}

/**
 * Uses the stable production host provided by Vercel when available, and the
 * current request origin otherwise (for example during local testing).
 */
export function resolveAppUrl(requestUrl: string, productionHost?: string): string {
  const host = productionHost?.trim().replace(/^https?:\/\//i, "").split("/")[0];
  if (host) {
    try {
      return normalizeAppUrl(`https://${host}`);
    } catch {
      // Fall through to the request origin when the platform value is invalid.
    }
  }
  return normalizeAppUrl(requestUrl);
}

/**
 * Decides whether a failed Telegram send should be retried on the same run.
 * A long retry_after is left for a later manual run so one chat cannot stall
 * the daily batch.
 */
export function retryDelayFor(
  result: TelegramReminderSendResult,
  attempt: number
): number | null {
  if (result.ok || !result.retryable || attempt >= MAX_SEND_ATTEMPTS - 1) {
    return null;
  }

  if (result.retryAfterSeconds === undefined) {
    return DEFAULT_RETRY_DELAY_MS;
  }

  if (!Number.isFinite(result.retryAfterSeconds) || result.retryAfterSeconds < 0) {
    return null;
  }

  const delayMs = result.retryAfterSeconds * 1000;
  if (delayMs > MAX_RETRY_AFTER_MS) return null;
  return Math.max(delayMs, DEFAULT_RETRY_DELAY_MS);
}

function failureCode(context: string, error: unknown): string {
  const code =
    error && typeof error === "object" && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
  if (typeof code === "string" && code.trim()) {
    return `${context}:${code.trim()}`.slice(0, 100);
  }
  if (error instanceof Error && error.name) {
    return `${context}:${error.name}`.slice(0, 100);
  }
  return context.slice(0, 100);
}

async function sendWithRetry(
  sendMessage: RunDailyRemindersOptions["sendMessage"],
  sleep: (milliseconds: number) => Promise<void>,
  chatId: string,
  text: string,
  buttonUrl: string
): Promise<TelegramReminderSendResult> {
  let attempt = 0;

  for (;;) {
    let result: TelegramReminderSendResult;
    try {
      result = await sendMessage(chatId, text, buttonUrl);
    } catch {
      result = { ok: false, retryable: true };
    }

    const delayMs = retryDelayFor(result, attempt);
    if (delayMs === null) return result;

    await sleep(delayMs);
    attempt += 1;
  }
}

export async function runDailyTelegramReminders(
  options: RunDailyRemindersOptions
): Promise<DailyReminderSummary> {
  const {
    store,
    sendMessage,
    appUrl,
    now = new Date(),
    concurrency = DEFAULT_CONCURRENCY,
    sleep = defaultSleep,
    logError = defaultLogError,
  } = options;

  const buttonUrl = normalizeAppUrl(appUrl);
  const reminderDate = witaDateFromMilliseconds(now.getTime());
  const accounts = await store.listLinkedAccounts();
  const workerCount = Math.max(
    1,
    Math.min(
      Number.isFinite(concurrency) ? Math.trunc(concurrency) : DEFAULT_CONCURRENCY,
      accounts.length
    )
  );

  const summary: DailyReminderSummary = {
    reminderDate,
    linked: accounts.length,
    sent: 0,
    skipped: 0,
    failed: 0,
  };

  async function markFailed(userId: string, reminderDate: string, code: string): Promise<void> {
    try {
      await store.markFailed(userId, reminderDate, code);
    } catch (error) {
      logError("reminder mark-failed error", failureCode("DELIVERY", error));
    }
  }

  async function processAccount(account: LinkedTelegramAccount): Promise<void> {
    let transactionCount: number;
    try {
      transactionCount = await store.countTransactions(account.userId, reminderDate);
    } catch (error) {
      logError("reminder transaction count error", failureCode("COUNT", error));
      summary.failed += 1;
      return;
    }

    const message = formatDailyReminderMessage(transactionCount);

    let claimed: boolean;
    try {
      claimed = await store.claimDelivery({
        userId: account.userId,
        reminderDate,
        kind: message.kind,
        transactionCount,
      });
    } catch (error) {
      logError("reminder claim error", failureCode("CLAIM", error));
      summary.failed += 1;
      return;
    }

    if (!claimed) {
      summary.skipped += 1;
      return;
    }

    let currentChatId: string | null;
    try {
      currentChatId = await store.findLinkedChatId(account.userId);
    } catch (error) {
      const code = failureCode("LINK_CHECK", error);
      logError("reminder link check error", code);
      await markFailed(account.userId, reminderDate, code);
      summary.failed += 1;
      return;
    }

    if (!currentChatId || currentChatId !== account.chatId) {
      try {
        await store.releaseClaim(account.userId, reminderDate);
      } catch (error) {
        logError("reminder release claim error", failureCode("RELEASE", error));
      }
      summary.skipped += 1;
      return;
    }

    const result = await sendWithRetry(
      sendMessage,
      sleep,
      account.chatId,
      message.text,
      buttonUrl
    );

    if (!result.ok) {
      const code = result.errorCode ? `TG_${result.errorCode}` : "TG_NETWORK";
      await markFailed(account.userId, reminderDate, code);
      summary.failed += 1;
      return;
    }

    try {
      await store.markSent(account.userId, reminderDate, now.toISOString());
    } catch (error) {
      // The message was delivered, so count it as sent. The delivery row stays
      // in its claimed state, which prevents an accidental duplicate resend.
      logError("reminder mark-sent error", failureCode("DELIVERY", error));
    }
    summary.sent += 1;
  }

  let cursor = 0;
  async function worker(): Promise<void> {
    for (;;) {
      const index = cursor;
      cursor += 1;
      if (index >= accounts.length) return;
      await processAccount(accounts[index]);
    }
  }

  if (accounts.length > 0) {
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }

  try {
    const cutoffDate = witaDateFromMilliseconds(
      now.getTime() - REMINDER_RETENTION_DAYS * DAY_MS
    );
    await store.deleteDeliveriesBefore(cutoffDate);
  } catch (error) {
    logError("reminder cleanup error", failureCode("CLEANUP", error));
  }

  return summary;
}
