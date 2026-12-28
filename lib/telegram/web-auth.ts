import "server-only";
import { createClient } from "@supabase/supabase-js";

export type AuthenticatedUser = {
  id: string;
  email?: string;
};

/**
 * Verifies the Supabase access token sent as "Authorization: Bearer <token>".
 * Returns null for missing, invalid, or expired tokens.
 */
export async function getAuthenticatedUser(request: Request): Promise<AuthenticatedUser | null> {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;

  const accessToken = header.slice(7).trim();
  if (!accessToken) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  try {
    const authClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await authClient.auth.getUser(accessToken);
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email };
  } catch {
    return null;
  }
}
