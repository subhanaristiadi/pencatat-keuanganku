export const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export type MonthOption = {
  value: string;
  label: string;
};

export const MONTH_OPTIONS_START = "2026-01";

function parseYear(month: string): number | null {
  const year = Number(month.slice(0, 4));
  return Number.isInteger(year) && year > 0 ? year : null;
}

export function formatMonthLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;

  const year = Number(match[1]);
  const monthName = MONTH_NAMES[Number(match[2]) - 1];
  return monthName ? `${monthName} ${year}` : month;
}

export function buildMonthOptions(
  selectedMonth: string,
  currentMonth: string,
  options: { startMonth?: string; yearsAhead?: number } = {}
): MonthOption[] {
  const { startMonth = MONTH_OPTIONS_START, yearsAhead = 1 } = options;
  const currentYear = parseYear(currentMonth) ?? new Date().getFullYear();
  const selectedYear = parseYear(selectedMonth) ?? currentYear;
  const minYear = parseYear(startMonth) ?? currentYear;
  const maxYear = Math.max(currentYear + yearsAhead, selectedYear);
  const result: MonthOption[] = [];

  for (let year = maxYear; year >= minYear; year -= 1) {
    for (let monthIndex = 11; monthIndex >= 0; monthIndex -= 1) {
      const value = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
      if (value < startMonth) continue;
      result.push({
        value,
        label: `${MONTH_NAMES[monthIndex]} ${year}`,
      });
    }
  }

  return result;
}
