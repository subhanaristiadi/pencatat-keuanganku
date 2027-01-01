import { NextResponse } from "next/server";
import { verifyTurnstileTokenWithCodes } from "@/lib/turnstile-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DEBUG SEMENTARA: memverifikasi token Turnstile dengan secret di environment
 * ini dan mengembalikan kode error mentah dari Cloudflare. Hapus file ini
 * setelah masalah login username selesai didiagnosis.
 */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const result = await verifyTurnstileTokenWithCodes(token);

  return NextResponse.json(
    {
      secretPresent: Boolean(process.env.TURNSTILE_SECRET_KEY?.trim()),
      secretLength: process.env.TURNSTILE_SECRET_KEY?.trim().length ?? 0,
      secretPrefix: process.env.TURNSTILE_SECRET_KEY?.trim().slice(0, 3) ?? "",
      tokenLength: token.length,
      ...result,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
