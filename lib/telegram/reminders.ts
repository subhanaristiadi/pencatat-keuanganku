import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  sendTelegramMessageDetailed,
  type InlineKeyboardMarkup,
} from "./api";
import { REMINDER_BUTTON_TEXT } from "./messages";
import {
  runDailyTelegramReminders,
  type ClaimReminderInput,
  type DailyReminderSummary,
  type LinkedTelegramAccount,
  type ReminderStore,
} from "./reminder-core";

const LINK_PAGE_SIZE = 500;

type CodedError = Error & { code?: string };

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code.trim()) return code.trim();
  }
  if (error instanceof Error && error.name) return error.name;
  return "unknown";
}

function codedError(context: string, error: unknown): CodedError {
  const wrapped = new Error(context) as CodedError;
  wrapped.code = `${context}:${errorCode(error)}`;
  return wrapped;
}

export function createSupabaseReminderStore(admin: SupabaseClient): ReminderStore {
  return {
    async listLinkedAccounts(): Promise<LinkedTelegramAccount[]> {
      const accounts: LinkedTelegramAccount[] = [];
      let from = 0;

      for (;;) {
        const { data, error } = await admin
          .from("telegram_links")
          .select("user_id, telegram_chat_id")
          .order("user_id", { ascending: true })
          .range(from, from + LINK_PAGE_SIZE - 1);

        if (error) throw codedError("telegram_links", error);

        const rows = (data ?? []) as Array<{
          user_id?: unknown;
          telegram_chat_id?: unknown;
        }>;

        for (const row of rows) {
          if (typeof row.user_id === "string" && typeof row.telegram_chat_id === "string") {
            accounts.push({ userId: row.user_id, chatId: row.telegram_chat_id });
          }
        }

        if (rows.length < LINK_PAGE_SIZE) break;
        from += LINK_PAGE_SIZE;
      }

      return accounts;
    },

    async countTransactions(userId: string, reminderDate: string): Promise<number> {
      const { count, error } = await admin
        .from("transactions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("tanggal", reminderDate);

      if (error) throw codedError("transactions", error);
      return typeof count === "number" && Number.isFinite(count) && count > 0 ? count : 0;
    },

    async claimDelivery(input: ClaimReminderInput): Promise<boolean> {
      const { data, error } = await admin.rpc("telegram_claim_reminder", {
        p_user_id: input.userId,
        p_reminder_date: input.reminderDate,
        p_message_kind: input.kind,
        p_transaction_count: input.transactionCount,
      });

      if (error) throw codedError("telegram_claim_reminder", error);
      return data === true;
    },

    async findLinkedChatId(userId: string): Promise<string | null> {
      const { data, error } = await admin
        .from("telegram_links")
        .select("telegram_chat_id")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw codedError("telegram_link_lookup", error);
      const chatId = (data as { telegram_chat_id?: unknown } | null)?.telegram_chat_id;
      return typeof chatId === "string" ? chatId : null;
    },

    async releaseClaim(userId: string, reminderDate: string): Promise<void> {
      const { error } = await admin
        .from("telegram_reminder_deliveries")
        .delete()
        .eq("user_id", userId)
        .eq("reminder_date", reminderDate)
        .eq("status", "sending");

      if (error) throw codedError("reminder_release", error);
    },

    async markSent(userId: string, reminderDate: string, sentAt: string): Promise<void> {
      const { error } = await admin
        .from("telegram_reminder_deliveries")
        .update({ status: "sent", sent_at: sentAt, error_code: null })
        .eq("user_id", userId)
        .eq("reminder_date", reminderDate)
        .eq("status", "sending");

      if (error) throw codedError("reminder_mark_sent", error);
    },

    async markFailed(userId: string, reminderDate: string, code: string): Promise<void> {
      const { error } = await admin
        .from("telegram_reminder_deliveries")
        .update({ status: "failed", error_code: code.slice(0, 100) })
        .eq("user_id", userId)
        .eq("reminder_date", reminderDate)
        .eq("status", "sending");

      if (error) throw codedError("reminder_mark_failed", error);
    },

    async deleteDeliveriesBefore(reminderDate: string): Promise<void> {
      const { error } = await admin
        .from("telegram_reminder_deliveries")
        .delete()
        .lt("reminder_date", reminderDate);

      if (error) throw codedError("reminder_cleanup", error);
    },
  };
}

export async function deliverDailyTelegramReminders(options: {
  admin: SupabaseClient;
  botToken: string;
  appUrl: string;
  now?: Date;
}): Promise<DailyReminderSummary> {
  const store = createSupabaseReminderStore(options.admin);

  return runDailyTelegramReminders({
    store,
    appUrl: options.appUrl,
    now: options.now,
    sendMessage: async (chatId, text, buttonUrl) => {
      const replyMarkup: InlineKeyboardMarkup = {
        inline_keyboard: [[{ text: REMINDER_BUTTON_TEXT, url: buttonUrl }]],
      };
      return sendTelegramMessageDetailed(options.botToken, chatId, text, replyMarkup);
    },
  });
}
