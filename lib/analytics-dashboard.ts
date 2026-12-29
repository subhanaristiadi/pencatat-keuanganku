import type { Transaction } from "./types";

export const DASHBOARD_PAYLOAD_TOKEN = "__DASHBOARD_PAYLOAD__";

export type DashboardTheme = "light" | "dark";

const MONTH_NAMES = [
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

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WEEKDAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

const EXPENSE_COLORS: Record<string, string> = {
  Makanan: "#f43f5e",
  Transport: "#8b5cf6",
  Belanja: "#0d9488",
  Tagihan: "#3b82f6",
  Lainnya: "#f59e0b",
  Gaji: "#0ea5e9",
};

const INCOME_COLORS: Record<string, string> = {
  Gaji: "#0d9488",
  Lainnya: "#38bdf8",
  Makanan: "#f43f5e",
  Transport: "#8b5cf6",
  Belanja: "#f59e0b",
  Tagihan: "#3b82f6",
};

const BUCKET_DEFINITIONS = [
  { label: "< Rp 20.000", min: 0, max: 19999 },
  { label: "Rp 20.000 – 49.999", min: 20000, max: 49999 },
  { label: "Rp 50.000 – 99.999", min: 50000, max: 99999 },
  { label: "Rp 100.000 – 249.999", min: 100000, max: 249999 },
  { label: "≥ Rp 250.000", min: 250000, max: Infinity },
];

export type DashboardTransaction = {
  date: string;
  day: number;
  weekday: string;
  type: "in" | "out";
  category: string;
  description: string;
  amount: number;
  color: string;
};

export type CategorySummary = {
  category: string;
  count: number;
  total: number;
  sharePct: number;
  color: string;
};

export type DailyPoint = {
  day: number;
  date: string;
  weekday: string;
  count: number;
  income: number;
  expense: number;
  balance: number;
};

export type WeekPoint = {
  name: string;
  startDay: number;
  endDay: number;
  count: number;
  income: number;
  expense: number;
  net: number;
};

export type BucketSummary = {
  label: string;
  count: number;
  total: number;
  countSharePct: number;
  valueSharePct: number;
};

export type TopExpense = {
  date: string;
  day: number;
  weekday: string;
  category: string;
  description: string;
  amount: number;
  color: string;
  sharePct: number;
};

export type AnalyticsDashboardData = {
  month: string;
  monthName: string;
  monthShort: string;
  year: number;
  monthLabel: string;
  days: number;
  generatedAt: string;
  generatedAtLabel: string;
  theme: DashboardTheme;
  openingBalance: number;
  income: number;
  expense: number;
  net: number;
  balance: number;
  transactionCount: number;
  incomeCount: number;
  expenseCount: number;
  savingsRatePct: number;
  expenseToIncomePct: number;
  balanceChangePct: number | null;
  averageDailyExpense: number;
  medianDailyExpense: number;
  averageExpenseTransaction: number;
  daysWithExpense: number;
  daysWithIncome: number;
  maxExpenseDay: DailyPoint;
  minExpenseDay: DailyPoint;
  peakBalanceDay: DailyPoint;
  categories: {
    income: CategorySummary[];
    expense: CategorySummary[];
  };
  daily: DailyPoint[];
  weeks: WeekPoint[];
  buckets: BucketSummary[];
  topExpenses: TopExpense[];
  transactions: DashboardTransaction[];
};

export type BuildAnalyticsDashboardInput = {
  month: string;
  openingBalance: number;
  transactions: Transaction[];
  generatedAt?: string;
  theme?: DashboardTheme;
};

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function parseMonth(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month);

  if (!match) {
    throw new Error(`Format bulan tidak valid: ${month}`);
  }

  const year = Number(match[1]);
  const monthNumber = Number(match[2]);

  if (monthNumber < 1 || monthNumber > 12) {
    throw new Error(`Format bulan tidak valid: ${month}`);
  }

  return {
    year,
    monthNumber,
    days: new Date(Date.UTC(year, monthNumber, 0)).getUTCDate(),
  };
}

function weekdayFor(year: number, monthNumber: number, day: number): string {
  return WEEKDAY_NAMES[new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay()];
}

function colorFor(type: "in" | "out", category: string): string {
  const palette = type === "out" ? EXPENSE_COLORS : INCOME_COLORS;
  return palette[category] ?? "#94a3b8";
}

function formatWita(date: Date): string {
  // WITA (Asia/Makassar) has a fixed UTC+8 offset and no daylight saving time.
  const wita = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const day = wita.getUTCDate();
  const month = MONTH_NAMES[wita.getUTCMonth()];
  const year = wita.getUTCFullYear();
  const hour = pad2(wita.getUTCHours());
  const minute = pad2(wita.getUTCMinutes());

  return `${day} ${month} ${year} pukul ${hour}.${minute} WITA`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function buildCategories(
  transactions: DashboardTransaction[],
  type: "in" | "out",
  total: number
): CategorySummary[] {
  const byCategory = new Map<string, CategorySummary>();

  for (const transaction of transactions) {
    if (transaction.type !== type) continue;

    const current = byCategory.get(transaction.category) ?? {
      category: transaction.category,
      count: 0,
      total: 0,
      sharePct: 0,
      color: transaction.color,
    };

    current.count += 1;
    current.total += transaction.amount;
    byCategory.set(transaction.category, current);
  }

  return [...byCategory.values()]
    .map((item) => ({
      ...item,
      total: roundMoney(item.total),
      sharePct: total > 0 ? (item.total / total) * 100 : 0,
    }))
    .sort(
      (a, b) =>
        b.total - a.total || a.category.localeCompare(b.category, "id-ID")
    );
}

export function buildAnalyticsDashboardData(
  input: BuildAnalyticsDashboardInput
): AnalyticsDashboardData {
  const { year, monthNumber, days } = parseMonth(input.month);
  const openingBalance = Number.isFinite(input.openingBalance)
    ? input.openingBalance
    : 0;
  const monthPrefix = `${input.month}-`;

  const daily: DailyPoint[] = Array.from({ length: days }, (_, index) => {
    const day = index + 1;

    return {
      day,
      date: `${monthPrefix}${pad2(day)}`,
      weekday: weekdayFor(year, monthNumber, day),
      count: 0,
      income: 0,
      expense: 0,
      balance: 0,
    };
  });

  const transactions: DashboardTransaction[] = [];
  let incomeCount = 0;
  let expenseCount = 0;

  for (const transaction of input.transactions) {
    if (!transaction.tanggal.startsWith(monthPrefix)) continue;

    const day = Number(transaction.tanggal.slice(8, 10));
    const amount = Number(transaction.jumlah);

    if (
      !Number.isInteger(day) ||
      day < 1 ||
      day > days ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      continue;
    }

    const type =
      transaction.tipe === "pemasukan"
        ? "in"
        : transaction.tipe === "pengeluaran"
          ? "out"
          : null;

    if (!type) continue;

    const category = String(transaction.kategori);
    const item: DashboardTransaction = {
      date: transaction.tanggal,
      day,
      weekday: weekdayFor(year, monthNumber, day),
      type,
      category,
      description: String(transaction.deskripsi ?? ""),
      amount: roundMoney(amount),
      color: colorFor(type, category),
    };

    transactions.push(item);

    const point = daily[day - 1];
    point.count += 1;

    if (type === "in") {
      point.income += item.amount;
      incomeCount += 1;
    } else {
      point.expense += item.amount;
      expenseCount += 1;
    }
  }

  let runningBalance = openingBalance;
  let income = 0;
  let expense = 0;

  for (const point of daily) {
    point.income = roundMoney(point.income);
    point.expense = roundMoney(point.expense);
    income += point.income;
    expense += point.expense;
    runningBalance = roundMoney(runningBalance + point.income - point.expense);
    point.balance = runningBalance;
  }

  income = roundMoney(income);
  expense = roundMoney(expense);

  const net = roundMoney(income - expense);
  const balance = roundMoney(openingBalance + net);
  const transactionCount = transactions.length;

  const expenseTransactions = transactions.filter((item) => item.type === "out");
  const sortedExpenses = [...expenseTransactions].sort(
    (a, b) =>
      b.amount - a.amount ||
      a.date.localeCompare(b.date) ||
      a.description.localeCompare(b.description, "id-ID")
  );

  const topExpenses: TopExpense[] = sortedExpenses
    .slice(0, 10)
    .map((item) => ({
      date: item.date,
      day: item.day,
      weekday: item.weekday,
      category: item.category,
      description: item.description,
      amount: item.amount,
      color: item.color,
      sharePct: expense > 0 ? (item.amount / expense) * 100 : 0,
    }));

  const weeks: WeekPoint[] = [];

  for (let startDay = 1, index = 1; startDay <= days; startDay += 7, index += 1) {
    const endDay = Math.min(startDay + 6, days);
    const slice = daily.slice(startDay - 1, endDay);
    const weekIncome = roundMoney(
      slice.reduce((total, point) => total + point.income, 0)
    );
    const weekExpense = roundMoney(
      slice.reduce((total, point) => total + point.expense, 0)
    );

    weeks.push({
      name: `M${index}`,
      startDay,
      endDay,
      count: slice.reduce((total, point) => total + point.count, 0),
      income: weekIncome,
      expense: weekExpense,
      net: roundMoney(weekIncome - weekExpense),
    });
  }

  const buckets: BucketSummary[] = BUCKET_DEFINITIONS.map((bucket) => {
    const items = expenseTransactions.filter(
      (item) => item.amount >= bucket.min && item.amount <= bucket.max
    );
    const total = roundMoney(
      items.reduce((sum, item) => sum + item.amount, 0)
    );

    return {
      label: bucket.label,
      count: items.length,
      total,
      countSharePct: expenseCount > 0 ? (items.length / expenseCount) * 100 : 0,
      valueSharePct: expense > 0 ? (total / expense) * 100 : 0,
    };
  });

  const maxExpenseDay = daily.reduce((best, point) =>
    point.expense > best.expense ? point : best
  );
  const minExpenseDay = daily.reduce((best, point) =>
    point.expense < best.expense ? point : best
  );
  const peakBalanceDay = daily.reduce((best, point) =>
    point.balance > best.balance ? point : best
  );

  const generatedDate = input.generatedAt ? new Date(input.generatedAt) : new Date();
  const safeGeneratedDate = Number.isNaN(generatedDate.getTime())
    ? new Date()
    : generatedDate;

  return {
    month: input.month,
    monthName: MONTH_NAMES[monthNumber - 1],
    monthShort: MONTH_SHORT_NAMES[monthNumber - 1],
    year,
    monthLabel: `${MONTH_NAMES[monthNumber - 1]} ${year}`,
    days,
    generatedAt: safeGeneratedDate.toISOString(),
    generatedAtLabel: formatWita(safeGeneratedDate),
    theme: input.theme === "dark" ? "dark" : "light",
    openingBalance: roundMoney(openingBalance),
    income,
    expense,
    net,
    balance,
    transactionCount,
    incomeCount,
    expenseCount,
    savingsRatePct: income > 0 ? (net / income) * 100 : 0,
    expenseToIncomePct: income > 0 ? (expense / income) * 100 : 0,
    balanceChangePct:
      openingBalance !== 0
        ? ((balance - openingBalance) / Math.abs(openingBalance)) * 100
        : null,
    averageDailyExpense: expense / days,
    medianDailyExpense: median(daily.map((point) => point.expense)),
    averageExpenseTransaction:
      expenseCount > 0 ? expense / expenseCount : 0,
    daysWithExpense: daily.filter((point) => point.expense > 0).length,
    daysWithIncome: daily.filter((point) => point.income > 0).length,
    maxExpenseDay,
    minExpenseDay,
    peakBalanceDay,
    categories: {
      income: buildCategories(transactions, "in", income),
      expense: buildCategories(transactions, "out", expense),
    },
    daily,
    weeks,
    buckets,
    topExpenses,
    transactions,
  };
}

export function serializeAnalyticsDashboardData(
  data: AnalyticsDashboardData
): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildAnalyticsDashboardHtml(
  template: string,
  data: AnalyticsDashboardData
): string {
  if (!template.includes(DASHBOARD_PAYLOAD_TOKEN)) {
    throw new Error("Template dashboard tidak memiliki penanda payload.");
  }

  const serialized = serializeAnalyticsDashboardData(data);

  return template.replace(
    DASHBOARD_PAYLOAD_TOKEN,
    () => serialized
  );
}
