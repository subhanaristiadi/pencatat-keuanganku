import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DEBUG SEMENTARA: cek token & raw sign-in dari environment Vercel. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const username = params.get("username") ?? "";
  const testToken = params.get("token") ?? "";
  const admin = getSupabaseAdmin();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  if (!admin) {
    return NextResponse.json({ adminClient: false, supabaseUrl: url });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("user_id, username")
    .eq("username", username)
    .maybeSingle();

  let adminUser = null;
  let adminUserError = null;
  if (profile?.user_id) {
    const res = await admin.auth.admin.getUserById(profile.user_id);
    adminUser = res.data?.user
      ? {
          id: res.data.user.id,
          email: res.data.user.email,
          emailConfirmed: Boolean(res.data.user.email_confirmed_at),
        }
      : null;
    adminUserError = res.error?.message ?? null;
  }

  let rawSignInTest: unknown = undefined;
  if (testToken && adminUser?.email) {
    const r = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: adminUser.email,
        password: "DefinitelyWrongPassword123!",
        gotrue_meta_security: { captcha_token: testToken },
      }),
    });
    const text = await r.text();
    rawSignInTest = {
      tokenLen: testToken.length,
      tokenTail: testToken.slice(-12),
      httpStatus: r.status,
      body: text.slice(0, 300),
    };
  }

  return NextResponse.json(
    {
      supabaseUrl: url,
      anonKeyPrefix: anonKey.slice(0, 16),
      anonKeyLength: anonKey.length,
      adminClient: true,
      username,
      profile,
      profileError: profileError?.message ?? null,
      adminUser,
      adminUserError,
      rawSignInTest,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
