import "server-only";

/**
 * Verifikasi token Cloudflare Turnstile di server.
 * Dipakai route yang tidak melewati verifikasi bawaan Supabase Auth
 * (misalnya login username memakai Admin API).
 *
 * Memerlukan TURNSTILE_SECRET_KEY di environment. Bila secret tidak
 * diset, verifikasi dilewati (CAPTCHA dianggap tidak diaktifkan).
 */

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (!secret) return true; // CAPTCHA tidak dikonfigurasi
  if (!token) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    // remoteip sengaja tidak dikirim: header proxy (x-forwarded-for) bisa
    // memuat IP yang berbeda dari IP browser saat menyelesaikan challenge,
    // sehingga siteverify menolak token yang sebenarnya sah.

    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body,
    });

    if (!response.ok) {
      console.error("[turnstile] siteverify HTTP", response.status);
      return false;
    }

    const result = (await response.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (result.success !== true) {
      console.error(
        "[turnstile] siteverify failed",
        JSON.stringify(result["error-codes"] ?? [])
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error(
      "[turnstile] siteverify request failed",
      error instanceof Error ? error.message : "unknown"
    );
    return false;
  }
}

/** Sama seperti verifyTurnstileToken, tetapi mengembalikan kode error mentah. */
export async function verifyTurnstileTokenWithCodes(
  token: string | undefined | null
): Promise<{ success: boolean; errorCodes: string[] }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (!secret) return { success: true, errorCodes: ["secret-not-configured"] };
  if (!token) return { success: false, errorCodes: ["missing-token"] };

  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
    });

    if (!response.ok) {
      return { success: false, errorCodes: [`http-${response.status}`] };
    }

    const result = (await response.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    return {
      success: result.success === true,
      errorCodes: result["error-codes"] ?? [],
    };
  } catch (error) {
    return {
      success: false,
      errorCodes: [error instanceof Error ? error.message : "unknown"],
    };
  }
}
