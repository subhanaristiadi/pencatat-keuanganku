import type { Profile } from "./types";

export const PROFILE_COLUMNS =
  "user_id, username, monthly_limit, username_changed_at" as const;

export type ProfileRow = {
  user_id: string;
  username: string | null;
  monthly_limit: number | string | null;
  username_changed_at: string | null;
};

export function parseProfileRow(row: ProfileRow): Profile {
  const rawLimit = row.monthly_limit;
  const parsedLimit =
    rawLimit === null || rawLimit === undefined || rawLimit === ""
      ? null
      : Number(rawLimit);

  return {
    userId: row.user_id,
    username: row.username ?? null,
    monthlyLimit:
      parsedLimit !== null && Number.isFinite(parsedLimit)
        ? parsedLimit
        : null,
    usernameChangedAt: row.username_changed_at ?? null,
  };
}
