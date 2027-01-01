import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DEBUG SEMENTARA: cek profil, admin lookup, dan sign-in (password dummy). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const username = params.get("username") ?? "";
  const testToken = params.get("test");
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

  let signInTest: unknown = undefined;
  if (testToken && adminUser?.email) {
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
      ? { code: (error as { code?: string }).code, status: error.status, message: error.message }
      : { unexpectedSuccess: true };
  }

  return NextResponse.json(
    {
      supabaseUrl: url,
      adminClient: true,
      username,
      profile,
      profileError: profileError?.message ?? null,
      adminUser,
      adminUserError,
      signInTest,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
