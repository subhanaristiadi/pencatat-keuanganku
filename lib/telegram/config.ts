import "server-only";

const BOT_USERNAME_PATTERN = /^[A-Za-z0-9_]{5,32}$/;

export function getTelegramBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token || !token.includes(":")) return null;
  return token;
}

export function getTelegramBotUsername(): string | null {
  const username = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  if (!username || !BOT_USERNAME_PATTERN.test(username)) return null;
  return username;
}

export function getTelegramWebhookSecret(): string | null {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!secret) return null;
  return secret;
}
