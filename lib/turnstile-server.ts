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
    if (remoteIp) body.set("remoteip", remoteIp);

    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body,
    });

    if (!response.ok) return false;

    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false;
  }
}
