import { normalizeUsername, validateUsername } from "./profile";

export type LoginIdentifier =
  | { kind: "email"; email: string }
  | { kind: "username"; username: string }
  | { kind: "invalid"; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Menentukan apakah input login berupa email atau username.
 * Awalan "@" pada username (misalnya @subhan_01) diterima dan diabaikan.
 */
export function parseLoginIdentifier(raw: string): LoginIdentifier {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { kind: "invalid", message: "Email atau username wajib diisi." };
  }

  if (trimmed.includes("@") && !trimmed.startsWith("@")) {
    if (!EMAIL_PATTERN.test(trimmed)) {
      return { kind: "invalid", message: "Format email tidak valid." };
    }

    return { kind: "email", email: trimmed };
  }

  const candidate = trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
  const normalized = normalizeUsername(candidate);

  if (!normalized) {
    return { kind: "invalid", message: "Username wajib diisi." };
  }

  const validation = validateUsername(normalized);

  if (!validation.valid) {
    return { kind: "invalid", message: validation.message };
  }

  return { kind: "username", username: validation.username };
}
