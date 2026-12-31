export const USERNAME_MIN_LENGTH = 4;
export const USERNAME_MAX_LENGTH = 20;
export const USERNAME_CHANGE_COOLDOWN_DAYS = 7;
export const MAX_MONTHLY_LIMIT = 999_999_999_999;

export const RESERVED_USERNAMES = [
  "admin",
  "administrator",
  "support",
  "help",
  "bantuan",
  "api",
  "login",
  "logout",
  "daftar",
  "profil",
  "profile",
  "pengaturan",
  "settings",
  "dashboard",
  "system",
  "sistem",
  "pencatatkeuanganku",
  "pencatat",
  "keuanganku",
  "official",
  "resmi",
] as const;

const USERNAME_PATTERN = /^[a-z][a-z0-9_]{2,18}[a-z0-9]$/;
const ALLOWED_CHARACTERS_PATTERN = /^[a-z0-9_]+$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

export type UsernameValidationResult =
  | { valid: true; username: string }
  | { valid: false; message: string };

export type UsernameCooldown = {
  locked: boolean;
  availableAt: Date | null;
  daysRemaining: number;
};

export type MonthlyLimitInputResult =
  | { valid: true; amount: number }
  | { valid: false; message: string };

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function validateUsername(value: string): UsernameValidationResult {
  const username = normalizeUsername(value);

  if (!username) {
    return { valid: false, message: "Username wajib diisi." };
  }

  if (
    username.length < USERNAME_MIN_LENGTH ||
    username.length > USERNAME_MAX_LENGTH
  ) {
    return {
      valid: false,
      message: `Username harus ${USERNAME_MIN_LENGTH}–${USERNAME_MAX_LENGTH} karakter.`,
    };
  }

  if (!ALLOWED_CHARACTERS_PATTERN.test(username)) {
    return {
      valid: false,
      message: "Username hanya boleh berisi huruf, angka, dan garis bawah (_).",
    };
  }

  if (!/^[a-z]/.test(username)) {
    return { valid: false, message: "Username harus diawali huruf." };
  }

  if (!/[a-z0-9]$/.test(username)) {
    return {
      valid: false,
      message: "Username harus diakhiri huruf atau angka.",
    };
  }

  if (username.includes("__")) {
    return {
      valid: false,
      message: "Username tidak boleh berisi dua garis bawah berturut-turut.",
    };
  }

  if ((RESERVED_USERNAMES as readonly string[]).includes(username)) {
    return { valid: false, message: "Username ini tidak dapat digunakan." };
  }

  if (!USERNAME_PATTERN.test(username)) {
    return { valid: false, message: "Format username tidak valid." };
  }

  return { valid: true, username };
}

export function getUsernameCooldown(
  changedAt: string | null | undefined,
  now: Date = new Date()
): UsernameCooldown {
  if (!changedAt) {
    return { locked: false, availableAt: null, daysRemaining: 0 };
  }

  const changed = new Date(changedAt);

  if (Number.isNaN(changed.getTime())) {
    return { locked: false, availableAt: null, daysRemaining: 0 };
  }

  const availableAt = new Date(
    changed.getTime() + USERNAME_CHANGE_COOLDOWN_DAYS * DAY_IN_MS
  );

  if (now.getTime() >= availableAt.getTime()) {
    return { locked: false, availableAt, daysRemaining: 0 };
  }

  return {
    locked: true,
    availableAt,
    daysRemaining: Math.ceil(
      (availableAt.getTime() - now.getTime()) / DAY_IN_MS
    ),
  };
}

export function parseMonthlyLimitInput(
  value: string
): MonthlyLimitInputResult {
  const trimmed = value.trim();

  if (!trimmed) {
    return { valid: false, message: "Limit pengeluaran wajib diisi." };
  }

  const amount = Number(trimmed);

  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
    return {
      valid: false,
      message: "Limit harus berupa bilangan bulat rupiah lebih dari 0.",
    };
  }

  if (amount > MAX_MONTHLY_LIMIT) {
    return { valid: false, message: "Limit pengeluaran terlalu besar." };
  }

  return { valid: true, amount };
}
