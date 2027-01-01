import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DEBUG SEMENTARA: cek token & sign-in (raw / sdk) dari environment Vercel. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const username = params.get("username") ?? "";
  const testToken = params.get("token") ?? "";
  const mode = params.get("mode") ?? "raw";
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
  if (profile?.user_id) {
    const res = await admin.auth.admin.getUserById(profile.user_id);
    adminUser = res.data?.user
      ? { id: res.data.user.id, email: res.data.user.email }
      : null;
  }

  let signInTest: unknown = undefined;
  if (testToken && adminUser?.email) {
    if (mode === "sdk") {
      const client = createClient(url, anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      const { error } = await client.auth.signInWithPassword({
        email: adminUser.email,
        password: "DefinitelyWrongPassword123!",
        options: { captchaToken: testToken },
      });
      signInTest = error
        ? {
            mode: "sdk",
            code: (error as { code?: string }).code,
            status: error.status,
            message: error.message,
          }
        : { mode: "sdk", unexpectedSuccess: true };
    } else {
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
      signInTest = {
        mode: "raw",
        httpStatus: r.status,
        body: text.slice(0, 300),
      };
    }
  }

  return NextResponse.json(
    {
      supabaseUrl: url,
      adminClient: true,
      username,
      profileError: profileError?.message ?? null,
      tokenLen: testToken.length,
      signInTest,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
