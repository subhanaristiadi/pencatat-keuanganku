import "server-only";

type TelegramApiResult<T = unknown> = {
  ok: boolean;
  result?: T;
  description?: string;
};

type InlineKeyboardMarkup = {
  inline_keyboard: Array<Array<{ text: string; callback_data: string }>>;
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
): Promise<TelegramApiResult<T>> {
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as
      | (TelegramApiResult<T> & { error_code?: number })
      | null;

    if (!response.ok || !data?.ok) {
      console.error(
        `[telegram] ${method} failed`,
        response.status,
        data?.error_code ?? "",
        data?.description ?? ""
      );
      return { ok: false, description: data?.description };
    }

    return { ok: true, result: data.result };
  } catch (error) {
    console.error(
      `[telegram] ${method} request error`,
      error instanceof Error ? error.name : "unknown"
    );
    return { ok: false };
  }
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  replyMarkup?: InlineKeyboardMarkup
): Promise<boolean> {
  const result = await callTelegram(botToken, "sendMessage", {
    chat_id: chatId,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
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
