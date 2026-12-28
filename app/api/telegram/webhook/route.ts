import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  getTelegramBotToken,
  getTelegramWebhookSecret,
} from "@/lib/telegram/config";
import {
  processTelegramUpdate,
  setUpdateStatus,
  TelegramUpdate,
} from "@/lib/telegram/bot";
import { secretsMatch } from "@/lib/telegram/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "unknown";
}

function ok() {
  return NextResponse.json({ ok: true });
}

type UpdateTarget = {
  kind: "message" | "callback_query";
  chatId: string;
};

function getUpdateTarget(update: TelegramUpdate): UpdateTarget | null {
  const messageChat = (
    update as {
      message?: { chat?: { id?: unknown } };
    }
  ).message?.chat;
  if (messageChat && (typeof messageChat.id === "number" || typeof messageChat.id === "string")) {
    return { kind: "message", chatId: String(messageChat.id) };
  }

  const callbackChat = (
    update as {
      callback_query?: { message?: { chat?: { id?: unknown } } };
    }
  ).callback_query?.message?.chat;
  if (
    callbackChat &&
    (typeof callbackChat.id === "number" || typeof callbackChat.id === "string")
  ) {
    return { kind: "callback_query", chatId: String(callbackChat.id) };
  }

  return null;
}

export async function POST(request: Request) {
  const botToken = getTelegramBotToken();
  const webhookSecret = getTelegramWebhookSecret();
  const admin = getSupabaseAdmin();

  if (!botToken || !webhookSecret || !admin) {
    console.error("[telegram] webhook is not fully configured");
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const providedSecret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!secretsMatch(providedSecret, webhookSecret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    const parsed = (await request.json()) as unknown;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !("update_id" in parsed) ||
      typeof parsed.update_id !== "number" ||
      !Number.isSafeInteger(parsed.update_id) ||
      parsed.update_id < 0
    ) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    update = parsed as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const target = getUpdateTarget(update);
  if (!target) {
    // Other update types (edited_message, channel posts, inline queries) are
    // not enabled for this bot and are acknowledged without processing.
    return ok();
  }

  const updateId = update.update_id;

  const { data: claimed, error: claimError } = await admin.rpc(
    "telegram_receive_update",
    {
      p_update_id: updateId,
      p_chat_id: target.chatId,
      p_kind: target.kind,
    }
  );

  if (claimError) {
    console.error("[telegram] claim update failed", errorCode(claimError));
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  if (!claimed) {
    return ok();
  }

  try {
    const outcome = await processTelegramUpdate(admin, botToken, update);
    await setUpdateStatus(admin, updateId, outcome);
    return ok();
  } catch (error) {
    console.error(
      "[telegram] webhook processing failed",
      error instanceof Error ? error.name : "unknown"
    );
    await setUpdateStatus(admin, updateId, "failed");
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
