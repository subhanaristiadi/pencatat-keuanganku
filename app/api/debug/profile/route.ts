import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DEBUG SEMENTARA: cek apakah service_role di Vercel bisa membaca profiles & admin users. */
export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username") ?? "";
  const admin = getSupabaseAdmin();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";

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

  return NextResponse.json(
    {
      supabaseUrl: url,
      adminClient: true,
      username,
      profile,
      profileError: profileError?.message ?? null,
      adminUser,
      adminUserError,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
