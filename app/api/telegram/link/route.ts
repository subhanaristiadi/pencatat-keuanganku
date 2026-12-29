import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  getTelegramBotToken,
  getTelegramBotUsername,
} from "@/lib/telegram/config";
import {
  generateLinkToken,
  hashLinkToken,
  LINK_TOKEN_TTL_MS,
} from "@/lib/telegram/crypto";
import { getAuthenticatedUser } from "@/lib/telegram/web-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "unknown";
}

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return jsonNoStore({ error: "Sesi tidak valid. Silakan masuk kembali." }, 401);
  }

  const admin = getSupabaseAdmin();
  const botToken = getTelegramBotToken();
  const botUsername = getTelegramBotUsername();

  if (!admin || !botToken || !botUsername) {
    return jsonNoStore({ configured: false, connected: false });
  }

  const { data, error } = await admin
    .from("telegram_links")
    .select("telegram_username, telegram_first_name, linked_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[telegram] link status query failed", errorCode(error));
    return jsonNoStore(
      { error: "Status Telegram gagal dimuat. Coba lagi beberapa saat." },
      500
    );
  }

  return jsonNoStore({
    configured: true,
    connected: Boolean(data),
    botUsername,
    username: data?.telegram_username ?? null,
    firstName: data?.telegram_first_name ?? null,
    linkedAt: data?.linked_at ?? null,
  });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return jsonNoStore({ error: "Sesi tidak valid. Silakan masuk kembali." }, 401);
  }

  const admin = getSupabaseAdmin();
  const botToken = getTelegramBotToken();
  const botUsername = getTelegramBotUsername();

  if (!admin || !botToken || !botUsername) {
    return jsonNoStore(
      { error: "Fitur Telegram belum dikonfigurasi di server." },
      503
    );
  }

  const token = generateLinkToken();
  const tokenHash = hashLinkToken(token);
  const expiresAt = new Date(Date.now() + LINK_TOKEN_TTL_MS);

  const { error: cleanupError } = await admin
    .from("telegram_link_requests")
    .delete()
    .eq("user_id", user.id);

  if (cleanupError) {
    console.error("[telegram] link request cleanup failed", errorCode(cleanupError));
    return jsonNoStore(
      { error: "Tautan Telegram gagal dibuat. Coba lagi beberapa saat." },
      500
    );
  }

  const { error: insertError } = await admin.from("telegram_link_requests").insert({
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: expiresAt.toISOString(),
  });

  if (insertError) {
    console.error("[telegram] link request insert failed", errorCode(insertError));
    return jsonNoStore(
      { error: "Tautan Telegram gagal dibuat. Coba lagi beberapa saat." },
      500
    );
  }

  return jsonNoStore(
    {
      url: `https://t.me/${botUsername}?start=${token}`,
      expiresAt: expiresAt.toISOString(),
    },
    201
  );
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return jsonNoStore({ error: "Sesi tidak valid. Silakan masuk kembali." }, 401);
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return jsonNoStore(
      { error: "Fitur Telegram belum dikonfigurasi di server." },
      503
    );
  }

  const { error: unlinkError } = await admin
    .from("telegram_links")
    .delete()
    .eq("user_id", user.id);

  if (unlinkError) {
    console.error("[telegram] unlink failed", errorCode(unlinkError));
    return jsonNoStore(
      { error: "Koneksi Telegram gagal diputus. Coba lagi beberapa saat." },
      500
    );
  }

  // Cleanup is best-effort: telegram_confirm_transaction also checks that an
  // active link exists, so stale pending buttons cannot save after unlink.
  const [pendingResult, requestResult] = await Promise.all([
    admin
      .from("telegram_pending_transactions")
      .update({ status: "cancelled", resolved_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("status", "pending"),
    admin.from("telegram_link_requests").delete().eq("user_id", user.id),
  ]);

  if (pendingResult.error) {
    console.error("[telegram] pending cleanup failed", errorCode(pendingResult.error));
  }
  if (requestResult.error) {
    console.error("[telegram] link request cleanup failed", errorCode(requestResult.error));
  }

  return jsonNoStore({ connected: false });
}
