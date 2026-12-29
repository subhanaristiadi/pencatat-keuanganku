import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { answerTelegramCallback, editTelegramMessage, sendTelegramMessage } from "./api";
import { hashLinkToken } from "./crypto";
import { parseTransactionText } from "./parse";
import {
  CHAT_ALREADY_LINKED_MESSAGE,
  formatDraftMessage,
  formatSavedMessage,
  HELP_MESSAGE,
  INVALID_LINK_MESSAGE,
  LINK_REVOKED_MESSAGE,
  LINK_SUCCESS_MESSAGE,
  NO_PENDING_MESSAGE,
  PENDING_CANCELLED_MESSAGE,
  PENDING_TTL_MS,
  START_WITHOUT_LINK_MESSAGE,
  TransactionPreview,
  UNLINKED_MESSAGE,
  witaDateFromUnixSeconds,
} from "./messages";
import { TransactionCategory, TransactionType } from "../types";

export type TelegramUser = {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
};

export type TelegramChat = {
  id: number;
  type: "private" | "group" | "supergroup" | "channel" | string;
};

export type TelegramMessage = {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
};

export type TelegramCallbackQuery = {
  id: string;
  from?: TelegramUser;
  message?: {
    message_id: number;
    chat: TelegramChat;
  };
  data?: string;
};

export type TelegramUpdate = {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
};

export type ProcessOutcome = "processed" | "ignored";

type AdminClient = SupabaseClient;

type TelegramLinkRow = {
  user_id: string;
  telegram_chat_id: string;
};

type ConfirmRow = {
  status: string;
  transaction_id: string | null;
  tipe: TransactionType | null;
  jumlah: number | string | null;
  deskripsi: string | null;
  kategori: TransactionCategory | null;
  tanggal: string | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function dbErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "unknown";
}

async function findLinkByChat(
  admin: AdminClient,
  chatId: string
): Promise<TelegramLinkRow | null> {
  const { data, error } = await admin
    .from("telegram_links")
    .select("user_id, telegram_chat_id")
    .eq("telegram_chat_id", chatId)
    .maybeSingle();

  if (error) throw new Error(`telegram_links lookup failed:${dbErrorCode(error)}`);
  return (data as TelegramLinkRow | null) ?? null;
}

async function setUpdateStatus(
  admin: AdminClient,
  updateId: number,
  status: "processed" | "ignored" | "failed"
): Promise<void> {
  const { error } = await admin
    .from("telegram_updates")
    .update({ status, processed_at: new Date().toISOString() })
    .eq("update_id", updateId);

  if (error) {
    console.error("[telegram] failed to update telegram_updates status", dbErrorCode(error));
  }
}

async function cancelOpenDrafts(
  admin: AdminClient,
  chatId: string,
  userId: string
): Promise<number> {
  const { data, error } = await admin
    .from("telegram_pending_transactions")
    .update({ status: "cancelled", resolved_at: new Date().toISOString() })
    .eq("chat_id", chatId)
    .eq("user_id", userId)
    .eq("status", "pending")
    .select("id");

  if (error) throw new Error(`telegram pending lookup failed:${dbErrorCode(error)}`);
  return data?.length ?? 0;
}

async function handleStart(
  admin: AdminClient,
  botToken: string,
  chatId: string,
  from: TelegramUser | undefined,
  payload: string
): Promise<void> {
  if (payload) {
    const { data, error } = await admin.rpc("telegram_link_complete", {
      p_token_hash: hashLinkToken(payload),
      p_chat_id: chatId,
      p_username: from?.username ?? null,
      p_first_name: from?.first_name ?? null,
    });

    if (error) {
      if (dbErrorCode(error) === "23505") {
        await sendTelegramMessage(botToken, chatId, CHAT_ALREADY_LINKED_MESSAGE);
        return;
      }
      throw new Error(`telegram_link_complete failed:${dbErrorCode(error)}`);
    }

    const linked = Array.isArray(data) && data.length > 0;
    await sendTelegramMessage(
      botToken,
      chatId,
      linked ? LINK_SUCCESS_MESSAGE : INVALID_LINK_MESSAGE
    );
    return;
  }

  const link = await findLinkByChat(admin, chatId);
  await sendTelegramMessage(
    botToken,
    chatId,
    link ? HELP_MESSAGE : START_WITHOUT_LINK_MESSAGE
  );
}

async function handleCommand(
  admin: AdminClient,
  botToken: string,
  chatId: string,
  from: TelegramUser | undefined,
  command: string,
  rest: string[]
): Promise<void> {
  const normalizedCommand = command.toLowerCase().split("@")[0];

  if (normalizedCommand === "/start") {
    await handleStart(admin, botToken, chatId, from, rest[0] ?? "");
    return;
  }

  if (normalizedCommand === "/bantuan" || normalizedCommand === "/help") {
    await sendTelegramMessage(botToken, chatId, HELP_MESSAGE);
    return;
  }

  if (normalizedCommand === "/batal") {
    const link = await findLinkByChat(admin, chatId);
    if (!link) {
      await sendTelegramMessage(botToken, chatId, UNLINKED_MESSAGE);
      return;
    }
    const cancelled = await cancelOpenDrafts(admin, chatId, link.user_id);
    await sendTelegramMessage(
      botToken,
      chatId,
      cancelled > 0 ? PENDING_CANCELLED_MESSAGE : NO_PENDING_MESSAGE
    );
    return;
  }

  // Unknown slash command: do not parse it as a transaction.
  await sendTelegramMessage(botToken, chatId, HELP_MESSAGE);
}

async function handleTransactionMessage(
  admin: AdminClient,
  botToken: string,
  message: TelegramMessage,
  chatId: string,
  text: string
): Promise<void> {
  const link = await findLinkByChat(admin, chatId);
  if (!link) {
    await sendTelegramMessage(botToken, chatId, UNLINKED_MESSAGE);
    return;
  }

  const parsed = parseTransactionText(text);

  if (!parsed.ok) {
    await sendTelegramMessage(botToken, chatId, parsed.message);
    return;
  }

  const tanggal = witaDateFromUnixSeconds(message.date);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + PENDING_TTL_MS).toISOString();

  // A newer transaction replaces any older unconfirmed draft in this chat,
  // so an old inline button cannot later save a second stale draft.
  await cancelOpenDrafts(admin, chatId, link.user_id);

  const { data: pending, error: pendingError } = await admin
    .from("telegram_pending_transactions")
    .insert({
      user_id: link.user_id,
      chat_id: chatId,
      tanggal,
      tipe: parsed.transaction.tipe,
      jumlah: parsed.transaction.jumlah,
      deskripsi: parsed.transaction.deskripsi,
      kategori: parsed.transaction.kategori,
      status: "pending",
      expires_at: expiresAt,
    })
    .select("id")
    .single();

  if (pendingError || !pending?.id) {
    throw new Error(`telegram_pending_transactions insert failed:${dbErrorCode(pendingError)}`);
  }

  const preview: TransactionPreview = {
    tanggal,
    ...parsed.transaction,
  };

  await sendTelegramMessage(botToken, chatId, formatDraftMessage(preview), {
    inline_keyboard: [
      [
        { text: "✅ Simpan", callback_data: `confirm:${pending.id}` },
        { text: "❌ Batal", callback_data: `cancel:${pending.id}` },
      ],
    ],
  });
}

async function handleMessage(
  admin: AdminClient,
  botToken: string,
  message: TelegramMessage
): Promise<ProcessOutcome> {
  if (message.chat.type !== "private" || message.from?.is_bot) {
    return "ignored";
  }

  const chatId = String(message.chat.id);
  const text = typeof message.text === "string" ? message.text.trim() : "";

  if (!text) {
    await sendTelegramMessage(
      botToken,
      chatId,
      "Saya hanya bisa membaca pesan teks. Kirim transaksi seperti: belanja di alfamart 30rb."
    );
    return "processed";
  }

  const [firstWord, ...rest] = text.split(/\s+/);
  const normalizedCommand = firstWord.toLowerCase().split("@")[0];

  if (normalizedCommand === "/catat") {
    await handleTransactionMessage(admin, botToken, message, chatId, rest.join(" "));
    return "processed";
  }

  if (firstWord.startsWith("/")) {
    await handleCommand(admin, botToken, chatId, message.from, firstWord, rest);
    return "processed";
  }

  await handleTransactionMessage(admin, botToken, message, chatId, text);
  return "processed";
}

function parseCallbackData(
  data: string | undefined
): { action: "confirm" | "cancel"; id: string } | null {
  if (!data) return null;
  const [action, id] = data.split(":");
  if ((action !== "confirm" && action !== "cancel") || !id || !UUID_PATTERN.test(id)) {
    return null;
  }
  return { action, id };
}

function previewFromRow(row: ConfirmRow): TransactionPreview | null {
  if (
    !row.tipe ||
    row.jumlah === null ||
    !row.deskripsi ||
    !row.kategori ||
    !row.tanggal
  ) {
    return null;
  }
  return {
    tanggal: row.tanggal,
    tipe: row.tipe,
    jumlah: row.jumlah,
    deskripsi: row.deskripsi,
    kategori: row.kategori,
  };
}

async function handleConfirmCallback(
  admin: AdminClient,
  botToken: string,
  chatId: string,
  messageId: number,
  callbackId: string,
  pendingId: string
): Promise<void> {
  const { data, error } = await admin.rpc("telegram_confirm_transaction", {
    p_pending_id: pendingId,
    p_chat_id: chatId,
  });

  if (error) throw new Error(`telegram_confirm_transaction failed:${dbErrorCode(error)}`);

  const row = (Array.isArray(data) ? data[0] : data) as ConfirmRow | null;
  if (!row) throw new Error("telegram_confirm_transaction returned no row");

  const preview = previewFromRow(row);
  let toast: string;
  let finalText: string;

  switch (row.status) {
    case "saved":
      toast = "Transaksi tersimpan.";
      finalText = preview ? formatSavedMessage(preview) : "✅ Transaksi tersimpan.";
      break;
    case "already_saved":
      toast = "Transaksi ini sudah tersimpan.";
      finalText = preview
        ? formatSavedMessage(preview)
        : "Transaksi ini sudah tersimpan sebelumnya.";
      break;
    case "cancelled":
      toast = "Draft ini sudah dibatalkan.";
      finalText = "Draft ini sudah dibatalkan sebelumnya. Tidak ada transaksi yang disimpan.";
      break;
    case "expired":
      toast = "Draft sudah kedaluwarsa.";
      finalText =
        "Draft ini sudah kedaluwarsa. Kirim ulang pesan transaksi untuk membuat draft baru.";
      break;
    case "not_linked":
      toast = "Akun Telegram ini sudah tidak terhubung.";
      finalText = LINK_REVOKED_MESSAGE;
      break;
    default:
      toast = "Draft tidak ditemukan untuk chat ini.";
      finalText = "Draft tidak ditemukan untuk chat ini. Tidak ada transaksi yang disimpan.";
  }

  await answerTelegramCallback(botToken, callbackId, toast);
  await editTelegramMessage(botToken, chatId, messageId, finalText);
}

async function handleCancelCallback(
  admin: AdminClient,
  botToken: string,
  chatId: string,
  messageId: number,
  callbackId: string,
  pendingId: string
): Promise<void> {
  const { data, error } = await admin.rpc("telegram_cancel_transaction", {
    p_pending_id: pendingId,
    p_chat_id: chatId,
  });

  if (error) throw new Error(`telegram_cancel_transaction failed:${dbErrorCode(error)}`);

  const status = typeof data === "string" ? data : "not_found";
  let toast: string;
  let finalText: string;

  switch (status) {
    case "cancelled":
      toast = "Draft dibatalkan.";
      finalText = "Draft dibatalkan. Tidak ada transaksi yang disimpan.";
      break;
    case "already_saved":
      toast = "Transaksi sudah tersimpan dan tidak bisa dibatalkan dari sini.";
      finalText =
        "Transaksi ini sudah tersimpan sebelumnya. Edit atau hapus lewat aplikasi bila perlu.";
      break;
    case "expired":
      toast = "Draft sudah kedaluwarsa.";
      finalText = "Draft ini sudah kedaluwarsa. Tidak ada transaksi yang disimpan.";
      break;
    default:
      toast = "Draft tidak ditemukan untuk chat ini.";
      finalText = "Draft tidak ditemukan untuk chat ini. Tidak ada transaksi yang disimpan.";
  }

  await answerTelegramCallback(botToken, callbackId, toast);
  await editTelegramMessage(botToken, chatId, messageId, finalText);
}

async function handleCallbackQuery(
  admin: AdminClient,
  botToken: string,
  callback: TelegramCallbackQuery
): Promise<ProcessOutcome> {
  const message = callback.message;
  if (!message || message.chat.type !== "private") {
    if (callback.id) {
      await answerTelegramCallback(
        botToken,
        callback.id,
        "Bot hanya melayani chat pribadi."
      );
    }
    return "ignored";
  }

  const chatId = String(message.chat.id);
  const parsed = parseCallbackData(callback.data);
  if (!parsed) {
    await answerTelegramCallback(botToken, callback.id, "Tombol tidak dikenali.");
    return "processed";
  }

  if (callback.from && String(callback.from.id) !== chatId) {
    await answerTelegramCallback(botToken, callback.id, "Tombol ini bukan untuk akun ini.");
    return "ignored";
  }

  const link = await findLinkByChat(admin, chatId);
  if (!link) {
    await answerTelegramCallback(botToken, callback.id, "Akun Telegram ini sudah tidak terhubung.");
    await editTelegramMessage(botToken, chatId, message.message_id, LINK_REVOKED_MESSAGE);
    return "processed";
  }

  if (parsed.action === "confirm") {
    await handleConfirmCallback(
      admin,
      botToken,
      chatId,
      message.message_id,
      callback.id,
      parsed.id
    );
  } else {
    await handleCancelCallback(
      admin,
      botToken,
      chatId,
      message.message_id,
      callback.id,
      parsed.id
    );
  }

  return "processed";
}

/**
 * Processes one already-claimed Telegram update. Throws only for database
 * failures before a state change is committed; all Telegram API failures are
 * caught by the api helpers so a saved transaction is never rolled back just
 * because a confirmation message could not be edited.
 */
export async function processTelegramUpdate(
  admin: AdminClient,
  botToken: string,
  update: TelegramUpdate
): Promise<ProcessOutcome> {
  if (update.message) {
    return handleMessage(admin, botToken, update.message);
  }
  if (update.callback_query) {
    return handleCallbackQuery(admin, botToken, update.callback_query);
  }
  return "ignored";
}

export { setUpdateStatus };
