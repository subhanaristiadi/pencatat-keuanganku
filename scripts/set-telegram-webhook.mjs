#!/usr/bin/env node
/**
 * Registers the Telegram webhook for the production/staging deployment.
 *
 * Usage (PowerShell):
 *   node --env-file=.env.local scripts/set-telegram-webhook.mjs https://your-app.vercel.app
 *   node --env-file=.env.local scripts/set-telegram-webhook.mjs https://your-app.vercel.app --info
 *   node --env-file=.env.local scripts/set-telegram-webhook.mjs --delete
 *
 * Required env vars: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET.
 * The token and secret are never printed.
 */

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const positional = args.filter((arg) => !arg.startsWith("--"));

const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();

if (!botToken || !botToken.includes(":")) {
  console.error("TELEGRAM_BOT_TOKEN belum diisi atau formatnya tidak valid.");
  process.exit(1);
}

async function callTelegram(method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) {
    console.error(`${method} gagal (HTTP ${response.status}):`, data?.description ?? "respons tidak valid");
    process.exit(1);
  }
  return data.result;
}

if (flags.has("--delete")) {
  const result = await callTelegram("deleteWebhook", { drop_pending_updates: false });
  console.log("Webhook dihapus:", result);
  process.exit(0);
}

if (flags.has("--info")) {
  const info = await callTelegram("getWebhookInfo");
  console.log(
    JSON.stringify(
      {
        url: info.url,
        pending_update_count: info.pending_update_count,
        allowed_updates: info.allowed_updates,
        last_error_date: info.last_error_date,
        last_error_message: info.last_error_message,
      },
      null,
      2
    )
  );
  process.exit(0);
}

if (!webhookSecret) {
  console.error("TELEGRAM_WEBHOOK_SECRET belum diisi.");
  process.exit(1);
}

const baseUrl = positional[0];
if (!baseUrl) {
  console.error(
    "Masukkan URL aplikasi, contoh: node scripts/set-telegram-webhook.mjs https://your-app.vercel.app"
  );
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(baseUrl);
} catch {
  console.error("URL aplikasi tidak valid.");
  process.exit(1);
}

if (parsedUrl.protocol !== "https:") {
  console.error("Telegram webhook membutuhkan URL HTTPS.");
  process.exit(1);
}

if (parsedUrl.search || parsedUrl.hash) {
  console.error("URL aplikasi tidak boleh memiliki query string atau hash.");
  process.exit(1);
}

const webhookUrl = `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, "")}/api/telegram/webhook`;

const result = await callTelegram("setWebhook", {
  url: webhookUrl,
  secret_token: webhookSecret,
  allowed_updates: ["message", "callback_query"],
});

console.log("Webhook terdaftar:", result);
console.log("URL:", webhookUrl);
console.log("allowed_updates: message, callback_query");
