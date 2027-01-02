# Security and Publishing Checklist

This repository is public. Treat every committed file as readable by anyone.

## Never commit

- Telegram bot tokens, webhook secrets, or `CRON_SECRET`
- AI/provider API keys
- n8n credential objects or credential identifiers
- Google service-account JSON or OAuth tokens
- Private chat IDs, webhook secrets, execution payloads, or real financial records
- Spreadsheet IDs/URLs unless the sheet is intentionally public

## Before each commit

1. Review the staged diff.
2. Search for token-like strings, API keys, `credentials`, `webhookId`, chat IDs, and spreadsheet IDs.
3. Use synthetic data in examples.
4. Sanitize exported workflow JSON before publishing.
5. Store secrets only in n8n Credentials or a suitable secret manager.

## If a secret was published

Revoking/rotating the secret at the provider is the first priority. Removing it from the latest commit does not remove it from Git history or copies already fetched. Clean repository history afterward when needed.

## Web app controls (Next.js + Supabase)

- **Authentication:** Supabase Auth with email confirmation for sign-up. Username login goes through `POST /api/auth/login` on the server; the account email is never returned to the browser.
- **CAPTCHA:** Cloudflare Turnstile (Managed widget) on sign-up, email login, username login, and password reset. Tokens are verified only by Supabase Auth. The username login route forwards the token through `signInWithPassword({ options: { captchaToken } })`; do not verify the same single-use token twice. The Turnstile secret belongs in Supabase (Settings → Authentication → Bot and Abuse Protection), not in Vercel env vars. The app only needs the public `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- **Password policy:** Supabase minimum password length is 8 and the sign-up/reset forms enforce the same minimum. The login form intentionally has no minimum length so existing users with 6–7 character passwords can still sign in; Supabase may return a non-blocking `weakPassword` notice.
- **Security headers:** `next.config.ts` sets CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. CSP allows Google Fonts and `challenges.cloudflare.com`; `unsafe-eval` is enabled only in development.
- **RLS:** User data is protected by Row Level Security. `public.is_username_available(text)` is intentionally executable by `anon` and `authenticated` because it only returns a boolean. `public.get_effective_opening_balance(date)` and `public.get_monthly_transaction_summary(date)` are `security invoker` RPCs executable by `authenticated`; both filter by `auth.uid()` and remain bound by RLS. `public.categories` is read-only for `authenticated` under RLS; writes go through the `security definer` RPCs `create_category`, `rename_category`, and `delete_category`, which check `auth.uid()` ownership. Telegram tables have RLS enabled with no policies and are accessed only with the service role.
- **Supabase security checklist status:** Rate limits are left at safe defaults; MFA TOTP is enabled server-side (no app enrollment UI yet); Leaked Password Protection is unavailable on the Free plan; `rls_auto_enable` is a built-in Supabase event-trigger function and is intentionally left untouched.

## Importing the workflow

The committed workflow JSON is a sanitized template, not a ready-to-run export. Replace placeholders in n8n, configure credentials securely, check the configured model and spreadsheet target, run the test checklist, and only then activate the workflow.
