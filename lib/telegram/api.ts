import "server-only";

type TelegramApiPayload<T = unknown> = {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
  parameters?: {
    retry_after?: number;
  };
};

export type TelegramCallResult<T = unknown> = {
  ok: boolean;
  result?: T;
  description?: string;
  errorCode?: number;
  retryAfterSeconds?: number;
  retryable: boolean;
};

export type InlineKeyboardButton =
  | { text: string; callback_data: string }
  | { text: string; url: string };

export type InlineKeyboardMarkup = {
  inline_keyboard: InlineKeyboardButton[][];
};

/**
 * Calls the Telegram Bot API without ever logging the bot token or message
 * contents. Failures are returned as { ok: false } so callers can decide
 * whether the underlying database change should still be considered done.
 */
export async function callTelegram<T = unknown>(
  botToken: string,
  method: string,
  payload: Record<string, unknown>
): Promise<TelegramCallResult<T>> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as TelegramApiPayload<T> | null;

    if (!response.ok || !data?.ok) {
      const errorCode =
        typeof data?.error_code === "number" ? data.error_code : response.status;
      const retryAfterRaw = data?.parameters?.retry_after;
      const retryAfterSeconds =
        typeof retryAfterRaw === "number" &&
        Number.isFinite(retryAfterRaw) &&
        retryAfterRaw >= 0
          ? retryAfterRaw
          : undefined;
      const retryable =
        errorCode === 429 ||
        errorCode >= 500 ||
        response.status === 429 ||
        response.status >= 500;

      console.error(
        `[telegram] ${method} failed`,
        response.status,
        data?.error_code ?? "",
        data?.description ?? ""
      );
      return {
        ok: false,
        description: data?.description,
        errorCode,
        retryAfterSeconds,
        retryable,
      };
    }

    return { ok: true, result: data.result, retryable: false };
  } catch (error) {
    console.error(
      `[telegram] ${method} request error`,
      error instanceof Error ? error.name : "unknown"
    );
    return { ok: false, retryable: true };
  }
}

export async function sendTelegramMessageDetailed(
  botToken: string,
  chatId: string,
  text: string,
  replyMarkup?: InlineKeyboardMarkup
): Promise<TelegramCallResult<unknown>> {
  return callTelegram(botToken, "sendMessage", {
    chat_id: chatId,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  replyMarkup?: InlineKeyboardMarkup
): Promise<boolean> {
  const result = await sendTelegramMessageDetailed(botToken, chatId, text, replyMarkup);
  return result.ok;
}

export async function editTelegramMessage(
  botToken: string,
  chatId: string,
  messageId: number,
  text: string
): Promise<boolean> {
  const result = await callTelegram(botToken, "editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    reply_markup: { inline_keyboard: [] },
  });
  return result.ok;
}

export async function answerTelegramCallback(
  botToken: string,
  callbackQueryId: string,
  text: string
): Promise<void> {
  await callTelegram(botToken, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text.slice(0, 200),
  });
}
