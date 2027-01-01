import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { validateUsername } from "@/lib/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVALID_CREDENTIALS = "Username atau kata sandi salah.";
const GENERIC_FAILURE = "Login gagal diproses. Coba lagi beberapa saat.";

function jsonNoStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function errorCode(error: unknown): string | undefined {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return undefined;
}

/**
 * Login memakai username. Supabase Auth hanya menerima email, jadi username
 * di-resolve ke email lewat service role di server. Email tidak pernah
 * dikirim balik ke browser; respons hanya berisi token sesi.
 */
export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return jsonNoStore({ error: "Permintaan tidak valid." }, 400);
  }

  const body =
    payload && typeof payload === "object"
      ? (payload as {
          username?: unknown;
          password?: unknown;
          captchaToken?: unknown;
        })
      : {};

  const password = typeof body.password === "string" ? body.password : "";

  if (!password) {
    return jsonNoStore({ error: "Kata sandi wajib diisi." }, 400);
  }

  // CAPTCHA diverifikasi oleh Supabase Auth (captcha protection), sama seperti
  // jalur login email. Token Turnstile diteruskan ke signInWithPassword di
  // bawah, jadi jangan verifikasi ganda di sini: token hanya bisa dipakai sekali.
  const captchaToken =
    typeof body.captchaToken === "string" && body.captchaToken
      ? body.captchaToken
      : undefined;

  if (password.length > 200) {
    return jsonNoStore({ error: INVALID_CREDENTIALS }, 401);
  }

  const rawUsername = typeof body.username === "string" ? body.username : "";
  const validation = validateUsername(rawUsername);

  if (!validation.valid) {
    // Format tidak mungkin terdaftar; jawab sama seperti kredensial salah
    // agar tidak membedakan username terdaftar dan tidak terdaftar.
    return jsonNoStore({ error: INVALID_CREDENTIALS }, 401);
  }

  const admin = getSupabaseAdmin();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!admin || !url || !anonKey) {
    console.error("[auth] username login is not configured on the server");
    return jsonNoStore(
      {
        error:
          "Login dengan username belum dikonfigurasi di server. Gunakan email untuk masuk.",
      },
      503
    );
  }

  const { data: profileRow, error: profileError } = await admin
    .from("profiles")
    .select("user_id")
    .eq("username", validation.username)
    .maybeSingle();

  if (profileError) {
    console.error(
      "[auth] username lookup failed",
      errorCode(profileError) ?? "unknown"
    );
    return jsonNoStore({ error: GENERIC_FAILURE }, 500);
  }

  if (!profileRow) {
    return jsonNoStore({ error: INVALID_CREDENTIALS }, 401);
  }

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(
    profileRow.user_id
  );

  if (userError || !userData?.user?.email) {
    console.error(
      "[auth] username account lookup failed",
      userError ? errorCode(userError) ?? "unknown" : "email_missing"
    );
    return jsonNoStore({ error: INVALID_CREDENTIALS }, 401);
  }

  const authClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data: signInData, error: signInError } =
    await authClient.auth.signInWithPassword({
      email: userData.user.email,
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });

  if (signInError) {
    const code = errorCode(signInError);

    if (code === "email_not_confirmed") {
      return jsonNoStore(
        {
          error:
            "Email belum dikonfirmasi. Buka tautan konfirmasi di inbox atau folder spam Anda.",
        },
        403
      );
    }

    if (signInError.status === 429 || code === "over_request_rate_limit") {
      return jsonNoStore(
        { error: "Terlalu banyak percobaan masuk. Coba lagi beberapa saat." },
        429
      );
    }

    if (
      code === "invalid_credentials" ||
      code === "captcha_failed" ||
      signInError.status === 400
    ) {
      return jsonNoStore({ error: INVALID_CREDENTIALS }, 401);
    }

    console.error(
      "[auth] username sign-in failed",
      code ?? String(signInError.status ?? "unknown")
    );
    return jsonNoStore({ error: GENERIC_FAILURE }, 500);
  }

  const session = signInData.session;

  if (!session) {
    return jsonNoStore({ error: GENERIC_FAILURE }, 500);
  }

  return jsonNoStore({
    session: {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    },
  });
}
