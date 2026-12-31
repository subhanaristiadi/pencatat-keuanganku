import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { secretsMatch } from "@/lib/telegram/crypto";
import { getTelegramBotToken } from "@/lib/telegram/config";
import { resolveAppUrl } from "@/lib/telegram/reminder-core";
import { deliverDailyTelegramReminders } from "@/lib/telegram/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token || null;
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  if (error instanceof Error && error.name) return error.name;
  return "unknown";
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    console.error("[telegram] CRON_SECRET is not configured");
    return jsonNoStore({ error: "Endpoint pengingat belum dikonfigurasi." }, 503);
  }

  if (!secretsMatch(bearerToken(request.headers.get("authorization")), cronSecret)) {
    return jsonNoStore({ error: "Unauthorized" }, 401);
  }

  const admin = getSupabaseAdmin();
  const botToken = getTelegramBotToken();
  if (!admin || !botToken) {
    console.error("[telegram] reminder endpoint is not fully configured");
    return jsonNoStore({ error: "Endpoint pengingat belum dikonfigurasi." }, 503);
  }

  try {
    const appUrl = resolveAppUrl(
      request.url,
      process.env.VERCEL_PROJECT_PRODUCTION_URL
    );
    const summary = await deliverDailyTelegramReminders({
      admin,
      botToken,
      appUrl,
    });
    return jsonNoStore(summary);
  } catch (error) {
    console.error("[telegram] daily reminder failed", errorCode(error));
    return jsonNoStore({ error: "Pengingat harian gagal diproses." }, 500);
  }
}
