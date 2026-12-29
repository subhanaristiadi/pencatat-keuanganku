import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

type AdminConfig = {
  url: string;
  key: string;
};

export function getSupabaseAdminConfig(): AdminConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

let cachedClient: { signature: string; client: SupabaseClient } | null = null;

/**
 * Server-only Supabase client using service_role. Never import this module
 * from a client component. RLS is bypassed by this client, so every caller
 * must scope queries to the authenticated user or verified Telegram chat.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const config = getSupabaseAdminConfig();
  if (!config) return null;

  const signature = `${config.url}:${config.key.slice(-8)}`;
  if (!cachedClient || cachedClient.signature !== signature) {
    cachedClient = {
      signature,
      client: createClient(config.url, config.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }),
    };
  }

  return cachedClient.client;
}
