
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CircleHelp,
  Clock3,
  LogOut,
  Plus,
  Pencil,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  SkipBack,
  SkipForward,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import { Session } from "@supabase/supabase-js";
import Link from "next/link";
import BrandMark from "./brand-mark";
import SiteFooter from "./site-footer";
import ThemeToggle from "./theme-toggle";
import {
  Profile,
  Transaction,
  TransactionType,
} from "@/lib/types";
import {
  categoryNamesForType,
  fetchCategories,
  optionsWithCurrent,
  pickCategoryForType,
  type Category,
} from "@/lib/categories";
import {
  clampPage,
  getPageWindow,
  getTotalPages,
  paginate,
} from "@/lib/pagination";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { fetchMonthTransactions } from "@/lib/month-transactions";
import { validateUsername } from "@/lib/profile";
import { parseLoginIdentifier } from "@/lib/login-identifier";
import {
  PROFILE_COLUMNS,
  ProfileRow,
  parseProfileRow,
} from "@/lib/profile-data";
import {
  evaluateFinancialCondition,
  FinancialCondition,
  formatConditionPercent,
} from "@/lib/financial-condition";
import { formatRupiah } from "@/lib/currency";
import { buildMonthOptions, formatMonthLabel } from "@/lib/month-options";
import {
  fetchEffectiveOpeningBalance,
  getPreviousMonth,
} from "@/lib/opening-balance";
import { TurnstileBox, turnstileEnabled } from "@/lib/turnstile";
import AnalyticsDashboardExport from "./analytics-dashboard-export";
import MonthlySummaryExport from "./monthly-summary-export";
import TelegramSettings from "./telegram-settings";

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const conditionIcons = {
  aman: <ShieldCheck size={22} aria-hidden="true" />,
  waspada: <ShieldAlert size={22} aria-hidden="true" />,
  tidak_aman: <ShieldX size={22} aria-hidden="true" />,
  belum_diatur: <CircleHelp size={22} aria-hidden="true" />,
  belum_berjalan: <Clock3 size={22} aria-hidden="true" />,
} as const;

function FinancialConditionCard({
  condition,
  expense,
  limit,
  loading,
  error,
}: {
  condition: FinancialCondition;
  expense: number;
  limit: number | null;
  loading: boolean;
  error: string;
}) {
  if (loading) {
    return (
      <section
        className="condition-card condition-loading"
        aria-label="Kondisi keuangan"
        aria-busy="true"
      >
        <span className="condition-icon">
          <span className="spinner" />
        </span>
        <div className="condition-body">
          <p className="eyebrow">KONDISI KEUANGAN</p>
          <h2>Memuat kondisi keuangan…</h2>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        className="condition-card condition-error"
        aria-label="Kondisi keuangan"
      >
        <span className="condition-icon">
          <CircleHelp size={22} aria-hidden="true" />
        </span>
        <div className="condition-body">
          <p className="eyebrow">KONDISI KEUANGAN</p>
          <h2>Belum dapat dimuat</h2>
          <p className="condition-description">{error}</p>
        </div>
      </section>
    );
  }

  const isNumeric = condition.status !== "belum_diatur" && condition.status !== "belum_berjalan";
  const percentUsed = condition.percentUsed ?? 0;
  const remaining = condition.remaining ?? 0;
  const progressWidth = Math.min(100, Math.max(0, percentUsed));

  const descriptions: Record<FinancialCondition["status"], string> = {
    aman: "Pengeluaran bulan terpilih masih di bawah 80% limit bulanan.",
    waspada:
      "Pengeluaran bulan terpilih sudah mencapai 80% limit atau lebih, tetapi belum melebihi limit.",
    tidak_aman: "Pengeluaran bulan terpilih melebihi limit bulanan.",
    belum_diatur:
      "Atur limit pengeluaran bulanan di halaman profil untuk melihat kondisi keuangan.",
    belum_berjalan:
      "Kondisi keuangan belum dapat dihitung untuk bulan yang belum berjalan.",
  };

  return (
    <section
      className={`condition-card condition-${condition.status}`}
      aria-label="Kondisi keuangan"
    >
      <span className="condition-icon">{conditionIcons[condition.status]}</span>
      <div className="condition-body">
        <div className="condition-heading">
          <div>
            <p className="eyebrow">KONDISI KEUANGAN</p>
            <h2>{condition.label}</h2>
          </div>
          <Link className="condition-link" href="/profil">
            {limit === null ? "Atur limit" : "Ubah limit"}
          </Link>
        </div>
        <p className="condition-description">{descriptions[condition.status]}</p>

        {isNumeric && limit !== null && (
          <>
            <div
              className="condition-progress"
              role="progressbar"
              aria-label="Pemakaian limit pengeluaran bulanan"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percentUsed)}
            >
              <span style={{ width: `${progressWidth}%` }} />
            </div>
            <p className="condition-detail">
              <strong>{formatConditionPercent(percentUsed)}</strong> dari limit{" "}
              {formatRupiah(limit)} · Pengeluaran {formatRupiah(expense)} ·{" "}
              {remaining >= 0
                ? `Sisa limit ${formatRupiah(remaining)}`
                : `Melebihi limit ${formatRupiah(Math.abs(remaining))}`}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

const today = () => {
  const date = new Date();

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<
    "login" | "signup" | "forgot-password" | "reset-password"
  >("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupUsername, setSignupUsername] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<{
    totalPemasukan: number;
    totalPengeluaran: number;
    jumlahTransaksi: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editDraft, setEditDraft] = useState({
    tanggal: "",
    tipe: "pengeluaran" as TransactionType,
    jumlah: "",
    deskripsi: "",
    kategori: "Makanan",
  });
  const [updatingTransaction, setUpdatingTransaction] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [openingBalance, setOpeningBalance] = useState(0);
  const [openingBalanceInput, setOpeningBalanceInput] = useState("0");
  const [openingBalanceIsManual, setOpeningBalanceIsManual] = useState(false);
  const [loadingOpeningBalance, setLoadingOpeningBalance] = useState(false);
  const [savingOpeningBalance, setSavingOpeningBalance] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pendingEmailConfirmation, setPendingEmailConfirmation] = useState(false);
  const [emailConfirmedPopup, setEmailConfirmedPopup] = useState(false);
  const [month, setMonth] = useState(today().slice(0, 7));
  const monthOptions = useMemo(
    () => buildMonthOptions(month, today().slice(0, 7)),
    [month]
  );
  const [typeFilter, setTypeFilter] = useState<"semua" | TransactionType>("semua");
  const [page, setPage] = useState(1);

  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);

  const resetTurnstile = useCallback(() => {
    setTurnstileToken("");
    setTurnstileResetSignal((n) => n + 1);
  }, []);

  const [draft, setDraft] = useState({
    tanggal: today(),
    tipe: "pengeluaran" as TransactionType,
    jumlah: "",
    deskripsi: "",
    kategori: "Makanan",
  });

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (alive) {
        setSession(data.session);
        setAuthReady(true);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        setSession(nextSession);
        setMessage("");
        setError("");

        if (event === "PASSWORD_RECOVERY") {
          setAuthMode("reset-password");
        }
      }
    );

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (params.get("confirmed") !== "1") return;

    params.delete("confirmed");
    const query = params.toString();

    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`
    );
    setPendingEmailConfirmation(true);
  }, []);

  useEffect(() => {
    if (!authReady || !pendingEmailConfirmation) return;

    if (session) {
      setEmailConfirmedPopup(true);
    }

    setPendingEmailConfirmation(false);
  }, [authReady, pendingEmailConfirmation, session]);

  useEffect(() => {
    if (!emailConfirmedPopup) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEmailConfirmedPopup(false);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [emailConfirmedPopup]);

  const loadTransactions = useCallback(async () => {
    if (!supabase || !session?.user.id) return;

    setLoading(true);
    setLoadingOpeningBalance(true);
    setError("");

    const startDate = `${month}-01`;

    const [rowsResult, summaryResult, openingResult] = await Promise.all([
      supabase
        .from("transactions")
        .select("id,user_id,tanggal,tipe,jumlah,deskripsi,kategori,created_at")
        .eq("user_id", session.user.id)
        .gte("tanggal", startDate)
        .lt(
          "tanggal",
          (() => {
            const [year, monthNumber] = month.split("-").map(Number);

            return `${monthNumber === 12 ? year + 1 : year}-${String(monthNumber === 12 ? 1 : monthNumber + 1).padStart(2, "0")}-01`;
          })()
        )
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(500),

      supabase.rpc("get_monthly_transaction_summary", {
        p_month: startDate,
      }),
      fetchEffectiveOpeningBalance(supabase, month),
    ]);

    if (rowsResult.error) {
      setError(rowsResult.error.message);
    } else {
      setTransactions((rowsResult.data ?? []) as Transaction[]);
    }

    if (summaryResult.error) {
      setSummary(null);
      setError(
        (current) =>
          current ||
          `Ringkasan bulanan gagal dimuat: ${summaryResult.error.message}`
      );
    } else {
      const row = Array.isArray(summaryResult.data)
        ? summaryResult.data[0]
        : null;

      setSummary(
        row
          ? {
              totalPemasukan: Number(row.total_pemasukan),
              totalPengeluaran: Number(row.total_pengeluaran),
              jumlahTransaksi: Number(row.jumlah_transaksi),
            }
          : {
              totalPemasukan: 0,
              totalPengeluaran: 0,
              jumlahTransaksi: 0,
            }
      );
    }

    if (openingResult.error) {
      setOpeningBalance(0);
      setOpeningBalanceInput("0");
      setOpeningBalanceIsManual(false);
      setError((current) => current || `Gagal memuat saldo awal: ${openingResult.error}`);
    } else {
      const { openingBalance: nextOpeningBalance, isManual } = openingResult.balance;
      setOpeningBalance(nextOpeningBalance);
      setOpeningBalanceInput(String(nextOpeningBalance));
      setOpeningBalanceIsManual(isManual);
    }

    setLoadingOpeningBalance(false);
    setLoading(false);
  }, [session?.user.id, month]);

  useEffect(() => {
    if (session) {
      void loadTransactions();
    } else {
      setTransactions([]);
      setSummary(null);
      setOpeningBalance(0);
      setOpeningBalanceInput("0");
      setOpeningBalanceIsManual(false);
      setLoadingOpeningBalance(false);
    }
  }, [session, loadTransactions]);

  useEffect(() => {
    if (!supabase || !session?.user.id) {
      setProfile(null);
      setProfileError("");
      setProfileLoading(false);
      return;
    }

    const client = supabase;
    const userId = session.user.id;
    let active = true;

    setProfileLoading(true);
    setProfileError("");

    client
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error: profileQueryError }) => {
        if (!active) return;

        if (profileQueryError) {
          setProfile(null);
          setProfileError(`Gagal memuat profil: ${profileQueryError.message}`);
        } else if (!data) {
          setProfile(null);
          setProfileError(
            "Profil tidak ditemukan. Pastikan skema database terbaru sudah dijalankan."
          );
        } else {
          setProfile(parseProfileRow(data as ProfileRow));
        }

        setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session?.user.id]);

  useEffect(() => {
    if (!supabase || !session?.user.id) {
      setCategories([]);
      setCategoriesError("");
      setCategoriesLoading(false);
      return;
    }

    const client = supabase;
    const userId = session.user.id;
    let active = true;

    setCategoriesLoading(true);

    fetchCategories(client, userId).then(({ categories: nextCategories, error }) => {
      if (!active) return;

      if (error) {
        setCategories([]);
        setCategoriesError(error);
      } else {
        setCategories(nextCategories);
        setCategoriesError("");
      }

      setCategoriesLoading(false);
    });

    return () => {
      active = false;
    };
  }, [session?.user.id]);

  useEffect(() => {
    if (categoriesLoading) return;

    const names = categoryNamesForType(categories, draft.tipe);

    setDraft((current) => {
      const nextKategori = pickCategoryForType(names, current.kategori);
      return nextKategori === current.kategori
        ? current
        : { ...current, kategori: nextKategori };
    });
  }, [categories, categoriesLoading, draft.tipe]);

  const draftCategoryOptions = optionsWithCurrent(
    categoryNamesForType(categories, draft.tipe),
    draft.kategori
  );
  const editCategoryOptions = optionsWithCurrent(
    categoryNamesForType(categories, editDraft.tipe),
    editDraft.kategori
  );

  const income = summary?.totalPemasukan ?? 0;
  const expense = summary?.totalPengeluaran ?? 0;
  const balance = openingBalance + income - expense;
  const previousMonthLabel = formatMonthLabel(getPreviousMonth(month));
  const financialCondition = evaluateFinancialCondition({
    month,
    currentMonth: today().slice(0, 7),
    expense,
    limit: profile?.monthlyLimit ?? null,
  });

  async function saveOpeningBalance(value: number): Promise<boolean> {
    if (!supabase || !session?.user.id) return false;
    const { error: saveError } = await supabase
      .from("monthly_balances")
      .upsert(
        { user_id: session.user.id, month: `${month}-01`, opening_balance: value },
        { onConflict: "user_id,month" }
      );

    if (saveError) {
      setError(`Gagal menyimpan saldo awal: ${saveError.message}`);
      return false;
    }
    setOpeningBalance(value);
    setOpeningBalanceInput(String(value));
    setOpeningBalanceIsManual(true);
    return true;
  }

  async function handleSaveOpeningBalance() {
    const amount = Number(openingBalanceInput);
    if (!Number.isFinite(amount)) {
      setError("Saldo awal harus berupa angka yang valid.");
      return;
    }

    setSavingOpeningBalance(true);
    setError("");
    setMessage("");
    const saved = await saveOpeningBalance(amount);
    if (saved) {
      setMessage("Saldo awal berhasil disimpan sebagai nilai manual bulan ini.");
    }
    setSavingOpeningBalance(false);
  }

  async function handleUseAutomaticOpeningBalance() {
    if (!supabase || !session?.user.id) return;

    if (
      !window.confirm(
        `Hapus saldo awal manual ${formatMonthLabel(month)} dan pakai saldo akhir ${previousMonthLabel}?`
      )
    ) {
      return;
    }

    setSavingOpeningBalance(true);
    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("monthly_balances")
      .delete()
      .eq("user_id", session.user.id)
      .eq("month", `${month}-01`);

    if (deleteError) {
      setError(`Gagal memakai saldo otomatis: ${deleteError.message}`);
      setSavingOpeningBalance(false);
      return;
    }

    const { balance: nextBalance, error: loadError } =
      await fetchEffectiveOpeningBalance(supabase, month);

    if (loadError) {
      setError(`Gagal memuat saldo otomatis: ${loadError}`);
      setSavingOpeningBalance(false);
      return;
    }

    setOpeningBalance(nextBalance.openingBalance);
    setOpeningBalanceInput(String(nextBalance.openingBalance));
    setOpeningBalanceIsManual(nextBalance.isManual);
    setMessage(
      `Saldo awal ${formatMonthLabel(month)} memakai saldo akhir ${previousMonthLabel}.`
    );
    setSavingOpeningBalance(false);
  }

  const visibleTransactions = useMemo(
    () =>
      transactions.filter(
        (item) => typeFilter === "semua" || item.tipe === typeFilter
      ),
    [transactions, typeFilter]
  );

  const totalPages = getTotalPages(visibleTransactions.length);
  const currentPage = clampPage(page, totalPages);
  const pageWindow = getPageWindow(currentPage, totalPages);
  const pagedTransactions = useMemo(
    () => paginate(visibleTransactions, currentPage),
    [visibleTransactions, currentPage]
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  function goToPage(nextPage: number) {
    setPage(clampPage(nextPage, totalPages));
  }

  async function loadMonthTransactionsForOutput(
    outputLabel: string
  ): Promise<Transaction[] | null> {
    if (!supabase || !session?.user.id) return null;

    const { transactions: rows, error: queryError } =
      await fetchMonthTransactions(supabase, session.user.id, month);

    if (queryError) {
      setError(`Gagal memuat transaksi untuk ${outputLabel}: ${queryError}`);
      return null;
    }

    return rows;
  }

  async function loadExportTransactions(): Promise<Transaction[] | null> {
    setExporting(true);
    setError("");

    try {
      return await loadMonthTransactionsForOutput("laporan");
    } finally {
      setExporting(false);
    }
  }

  async function loadAnalyticsTransactions(): Promise<Transaction[]> {
    if (!supabase || !session?.user.id) {
      throw new Error("Sesi login tidak ditemukan.");
    }

    const { transactions: rows, error: queryError } =
      await fetchMonthTransactions(supabase, session.user.id, month);

    if (queryError) {
      throw new Error(queryError);
    }

    return rows;
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) return;

    // CAPTCHA aktif hanya bila sitekey tersedia. Saat aktif, semua mode
    // auth (login, signup, lupa password) wajib membawa token Turnstile.
    if (turnstileEnabled && !turnstileToken) {
      setError(
        "Verifikasi keamanan belum selesai. Tunggu sesaat lalu coba lagi."
      );
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    if (authMode === "forgot-password") {
      const { error: resetRequestError } =
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/`,
          captchaToken: turnstileToken || undefined,
        });

      if (resetRequestError) {
        setError(resetRequestError.message);
      } else {
        // This wording is intentionally neutral to avoid revealing whether an
        // email address has a registered account.
        setMessage(
          "Jika email terdaftar, tautan untuk mengatur ulang kata sandi telah dikirim. Periksa inbox dan folder spam."
        );
      }

      setLoading(false);
      return;
    }

    if (authMode === "reset-password") {
      // Flow ini hanya dijangkau setelah verifikasi via tautan email dari
      // Supabase (PASSWORD_RECOVERY), sehingga CAPTCHA tidak diperlukan.
      const { error: updatePasswordError } = await supabase.auth.updateUser({
        password,
      });

      if (updatePasswordError) {
        setError(updatePasswordError.message);
      } else {
        setPassword("");
        await supabase.auth.signOut();
        setAuthMode("login");
        setMessage("Kata sandi berhasil diperbarui. Silakan masuk kembali.");
      }

      setLoading(false);
      return;
    }

    let loginEmail: string | null = null;

    if (authMode === "login") {
      const parsed = parseLoginIdentifier(email);

      if (parsed.kind === "invalid") {
        setError(parsed.message);
        setLoading(false);
        return;
      }

      if (parsed.kind === "username") {
        try {
          const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: parsed.username,
              password,
              captchaToken: turnstileToken || undefined,
            }),
          });

          const payload = (await response.json().catch(() => null)) as
            | {
                session?: {
                  access_token?: string;
                  refresh_token?: string;
                };
                error?: string;
              }
            | null;

          if (!response.ok) {
            const serverMessage = payload?.error?.trim();
            setError(
              serverMessage ||
                (response.status === 401
                  ? "Username atau kata sandi salah."
                  : "Login gagal diproses. Coba lagi beberapa saat.")
            );
          } else if (
            !payload?.session?.access_token ||
            !payload?.session?.refresh_token
          ) {
            setError("Login gagal diproses. Coba lagi beberapa saat.");
          } else {
            const { error: setSessionError } = await supabase.auth.setSession({
              access_token: payload.session.access_token,
              refresh_token: payload.session.refresh_token,
            });

            if (setSessionError) {
              setError(
                "Login berhasil, tetapi sesi gagal disimpan. Coba lagi."
              );
            } else {
              setMessage("Berhasil masuk.");
            }
          }
        } catch {
          setError("Login gagal diproses. Periksa koneksi lalu coba lagi.");
        }

        setLoading(false);
        return;
      }

      loginEmail = parsed.email;
    }

    let signupUsernameValue: string | null = null;

    if (authMode === "signup") {
      const validation = validateUsername(signupUsername);

      if (!validation.valid) {
        setError(validation.message);
        setLoading(false);
        return;
      }

      signupUsernameValue = validation.username;

      const { data: available, error: availabilityError } = await supabase.rpc(
        "is_username_available",
        { p_username: signupUsernameValue }
      );

      if (availabilityError) {
        setError(`Gagal memeriksa username: ${availabilityError.message}`);
        setLoading(false);
        return;
      }

      if (!available) {
        setError("Username sudah dipakai. Pilih username lain.");
        setLoading(false);
        return;
      }
    }

    const result =
      authMode === "signup"
        ? await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/?confirmed=1`,
              data: { username: signupUsernameValue },
              captchaToken: turnstileToken || undefined,
            },
          })
        : await supabase.auth.signInWithPassword({
            email: loginEmail ?? email.trim(),
            password,
            options: {
              captchaToken: turnstileToken || undefined,
            },
          });

    if (result.error) {
      setError(
        authMode === "login" &&
          result.error.message.toLowerCase() === "invalid login credentials"
          ? "Email/username atau kata sandi salah. Lupa password? Silahkan klik tombol lupa password."
          : authMode === "signup" &&
              result.error.message.toLowerCase().includes("database error")
            ? "Pendaftaran gagal disimpan. Pastikan username belum dipakai, lalu coba lagi."
            : result.error.message
      );
    } else if (
      authMode === "signup" &&
      result.data.user?.identities?.length === 0
    ) {
      setError(
        "Email sudah terdaftar. Silakan masuk atau gunakan fitur lupa password."
      );
    } else if (authMode === "signup" && !result.data.session) {
      setMessage(
        "Akun dibuat. Cek inbox/folder spam Anda untuk email konfirmasi."
      );
    } else {
      setMessage("Berhasil masuk.");
    }

    // Token Turnstile sekali pakai; siapkan token baru untuk percobaan berikutnya.
    resetTurnstile();
    setLoading(false);
  }

  async function handleLogout() {
    if (!supabase) return;

    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
    }
  }

  function handleDraftTypeChange(nextType: TransactionType) {
    const names = categoryNamesForType(categories, nextType);
    setDraft((current) => ({
      ...current,
      tipe: nextType,
      kategori: pickCategoryForType(names, current.kategori),
    }));
  }

  function handleEditTypeChange(nextType: TransactionType) {
    const names = categoryNamesForType(categories, nextType);
    setEditDraft((current) => ({
      ...current,
      tipe: nextType,
      kategori: pickCategoryForType(names, current.kategori),
    }));
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !session?.user.id) return;

    const amount = Number(draft.jumlah);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Jumlah harus lebih besar dari 0.");
      return;
    }

    if (!draft.deskripsi.trim()) {
      setError("Deskripsi wajib diisi.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const { error: insertError } = await supabase
      .from("transactions")
      .insert({
        user_id: session.user.id,
        tanggal: draft.tanggal,
        tipe: draft.tipe,
        jumlah: amount,
        deskripsi: draft.deskripsi.trim(),
        kategori: draft.kategori,
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setMessage("Transaksi berhasil disimpan.");

      setDraft({
        tanggal: today(),
        tipe: "pengeluaran",
        jumlah: "",
        deskripsi: "",
        kategori: pickCategoryForType(
          categoryNamesForType(categories, "pengeluaran"),
          "Makanan"
        ),
      });

      setPage(1);
      await loadTransactions();
    }

    setSaving(false);
  }

  function handleEditOpen(item: Transaction) {
    setEditingTransaction(item);
    setEditDraft({
      tanggal: item.tanggal,
      tipe: item.tipe,
      jumlah: String(item.jumlah),
      deskripsi: item.deskripsi,
      kategori: item.kategori,
    });
    setError("");
    setMessage("");
  }

  function handleEditCancel() {
    if (updatingTransaction) return;
    setEditingTransaction(null);
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !session?.user.id || !editingTransaction) return;

    const amount = Number(editDraft.jumlah);
    const description = editDraft.deskripsi.trim();

    if (!editDraft.tanggal) {
      setError("Tanggal wajib diisi.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Jumlah harus lebih besar dari 0.");
      return;
    }
    if (!description || description.length > 500) {
      setError("Deskripsi wajib diisi dan maksimal 500 karakter.");
      return;
    }

    setUpdatingTransaction(true);
    setError("");
    setMessage("");

    const { data, error: updateError } = await supabase
      .from("transactions")
      .update({
        tanggal: editDraft.tanggal,
        tipe: editDraft.tipe,
        jumlah: amount,
        deskripsi: description,
        kategori: editDraft.kategori,
      })
      .eq("id", editingTransaction.id)
      .eq("user_id", session.user.id)
      .select("id")
      .single();

    if (updateError) {
      setError(`Gagal memperbarui transaksi di Supabase: ${updateError.message}`);
    } else if (!data) {
      setError("Transaksi tidak ditemukan atau tidak memiliki akses untuk mengubahnya.");
    } else {
      setEditingTransaction(null);
      setMessage("Transaksi berhasil diperbarui dan disimpan ke Supabase.");
      await loadTransactions();
    }

    setUpdatingTransaction(false);
  }

  async function handleDelete(item: Transaction) {
    if (!supabase || !session?.user.id) return;

    if (!window.confirm(`Hapus transaksi "${item.deskripsi}"?`)) return;

    setError("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("transactions")
      .delete()
      .eq("id", item.id)
      .eq("user_id", session.user.id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setMessage("Transaksi dihapus.");
      await loadTransactions();
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Pencatat Keuanganku">
          <span className="brand-mark">
            <BrandMark size={28} />
          </span>
          <span>
            <strong>Pencatat Keuanganku</strong>
            <small>Keuangan lebih teratur</small>
          </span>
        </Link>

        <div className="account">
          <ThemeToggle />
          {session && (
            <>
              <Link
                className="profile-link"
                href="/profil"
                title="Buka profil"
                aria-label="Buka profil"
              >
                <UserRound size={15} aria-hidden="true" />
                <span>
                  {profile?.username
                    ? `@${profile.username}`
                    : session.user.email}
                </span>
              </Link>
              <button
                className="icon-button"
                onClick={handleLogout}
                title="Keluar"
                aria-label="Keluar"
              >
                <LogOut size={18} />
              </button>
            </>
          )}
        </div>
      </header>

      {!isSupabaseConfigured ? (
        <section className="setup-card">
          <span className="setup-icon">
            <CircleDollarSign size={27} />
          </span>
          <p className="eyebrow">PENGATURAN AWAL</p>
          <h1>Hubungkan aplikasi ke Supabase</h1>
          <p>
            Frontend sudah disiapkan, tetapi kredensial project belum
            dikonfigurasi.
          </p>
          <ol>
            <li>Buat project di Supabase.</li>
            <li>
              Jalankan SQL dari file <code>supabase/schema.sql</code> melalui
              SQL Editor.
            </li>
            <li>
              Salin <code>.env.example</code> menjadi <code>.env.local</code>{" "}
              lalu isi URL dan publishable/anon key dari project.
            </li>
            <li>Restart server development.</li>
          </ol>
          <p className="security-note">
            Gunakan hanya publishable/anon key di frontend. Jangan pernah
            memasukkan service_role key.
          </p>
        </section>
      ) : !authReady ? (
        <div className="center-state">
          <span className="spinner" /> Memuat sesi…
        </div>
      ) : !session || authMode === "reset-password" ? (
        <section className="auth-layout">
          <div className="intro-panel">
            <p className="eyebrow">CATAT • PANTAU • EVALUASI</p>
            <h1>Kenali ke mana uang Anda pergi.</h1>
            <p>
              Catat pemasukan dan pengeluaran, tetapkan limit bulanan, lalu
              lihat ke mana uang Anda pergi lewat Dashboard Analitik.
            </p>
            <div className="intro-highlights">
              <div className="intro-highlight">
                <span>
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <strong>Kondisi Keuangan</strong>
                  <p>
                    Pantau pengeluaran terhadap limit bulanan: Aman, Waspada,
                    atau Tidak aman.
                  </p>
                </div>
              </div>
              <div className="intro-highlight">
                <span>
                  <BarChart3 size={18} />
                </span>
                <div>
                  <strong>Dashboard Analitik</strong>
                  <p>
                    Grafik arus kas, komposisi kategori, dan 10 pengeluaran
                    terbesar. Ekspor juga ke Excel.
                  </p>
                </div>
              </div>
            </div>
            <div className="intro-stat">
              <span>
                <Check size={17} />
              </span>
              Data tersimpan di database pribadi Anda
            </div>
            <div className="intro-stat">
              <span>
                <Check size={17} />
              </span>
              Kategori transaksi yang konsisten
            </div>
          </div>

          <div className="auth-card">
            <div className="auth-heading">
              <h2>
                {authMode === "login"
                  ? "Selamat datang"
                  : authMode === "signup"
                    ? "Buat akun"
                    : authMode === "forgot-password"
                      ? "Lupa kata sandi"
                      : "Atur kata sandi baru"}
              </h2>
              <p>
                {authMode === "login"
                  ? "Masuk dengan email atau username untuk melihat catatan keuangan Anda."
                  : authMode === "signup"
                    ? "Daftar dengan username, email, dan kata sandi."
                    : authMode === "forgot-password"
                      ? "Masukkan email Anda. Kami akan mengirimkan tautan untuk mengatur ulang kata sandi."
                      : "Masukkan kata sandi baru untuk akun Anda."}
              </p>
            </div>

            <form onSubmit={handleAuth} className="stack-form">
              {authMode === "signup" && (
                <label>
                  Username
                  <input
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    minLength={4}
                    maxLength={20}
                    value={signupUsername}
                    onChange={(e) =>
                      setSignupUsername(e.target.value.toLowerCase())
                    }
                    placeholder="contoh: subhan_01"
                  />
                  <small className="field-hint">
                    4–20 karakter: huruf, angka, dan garis bawah (_). Diawali
                    huruf.
                  </small>
                </label>
              )}

              {authMode !== "reset-password" && (
                <label>
                  {authMode === "login" ? "Email atau username" : "Email"}
                  <input
                    type={authMode === "login" ? "text" : "email"}
                    autoComplete={authMode === "login" ? "username" : "email"}
                    autoCapitalize={authMode === "login" ? "none" : undefined}
                    spellCheck={authMode === "login" ? false : undefined}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      authMode === "login"
                        ? "nama@email.com atau username"
                        : "nama@email.com"
                    }
                  />
                </label>
              )}

              {authMode !== "forgot-password" && (
                <label>
                  {authMode === "reset-password"
                    ? "Kata sandi baru"
                    : "Kata sandi"}
                  <input
                    type="password"
                    autoComplete={
                      authMode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={authMode === "login" ? undefined : 8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      authMode === "login"
                        ? "Kata sandi"
                        : "Minimal 8 karakter"
                    }
                  />
                </label>
              )}

              {error && <p className="notice error">{error}</p>}
              {message && <p className="notice success">{message}</p>}

              {authMode !== "reset-password" && (
                <TurnstileBox
                  onToken={setTurnstileToken}
                  onReset={resetTurnstile}
                  resetSignal={turnstileResetSignal}
                />
              )}

              {authMode === "signup" && (
                <p className="auth-consent">
                  Dengan membuat akun, Anda menyetujui{" "}
                  <Link href="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>{" "}
                  dan{" "}
                  <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>.
                </p>
              )}

              <button
                className="primary-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Memproses…"
                  : authMode === "login"
                    ? "Masuk"
                    : authMode === "signup"
                      ? "Buat akun"
                      : authMode === "forgot-password"
                        ? "Kirim tautan reset"
                        : "Simpan kata sandi baru"}
              </button>
            </form>

            {authMode === "login" ? (
              <>
                <p className="auth-switch">
                  <button
                    onClick={() => {
                      setAuthMode("forgot-password");
                      setError("");
                      setMessage("");
                    }}
                  >
                    Lupa password?
                  </button>
                </p>
                <p className="auth-switch">
                  Belum punya akun?{" "}
                  <button
                    onClick={() => {
                      setAuthMode("signup");
                      setError("");
                      setMessage("");
                    }}
                  >
                    Daftar
                  </button>
                </p>
              </>
            ) : authMode === "signup" ? (
              <p className="auth-switch">
                Sudah punya akun?{" "}
                <button
                  onClick={() => {
                    setAuthMode("login");
                    setError("");
                    setMessage("");
                  }}
                >
                  Masuk
                </button>
              </p>
            ) : authMode === "forgot-password" ? (
              <p className="auth-switch">
                Ingat kata sandi Anda?{" "}
                <button
                  onClick={() => {
                    setAuthMode("login");
                    setError("");
                    setMessage("");
                  }}
                >
                  Kembali ke masuk
                </button>
              </p>
            ) : null}
          </div>
        </section>
      ) : (
        <>
          <section className="page-heading">
            <div>
              <p className="eyebrow">RINGKASAN KEUANGAN</p>
              <h1>Dashboard</h1>
              <p>Ringkasan pemasukan dan pengeluaran Anda.</p>
            </div>

            <label className="month-picker">
              <CalendarDays size={17} aria-hidden="true" />
              <select
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setPage(1);
                }}
                aria-label="Pilih bulan"
              >
                {monthOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="month-picker-chevron"
                size={15}
                aria-hidden="true"
              />
            </label>
            <div className="page-heading-actions">
              <MonthlySummaryExport
                month={month}
                income={income}
                expense={expense}
                openingBalance={openingBalance}
                balance={balance}
                loadTransactions={loadExportTransactions}
                exporting={exporting}
              />
              <AnalyticsDashboardExport
                month={month}
                openingBalance={openingBalance}
                loadTransactions={loadAnalyticsTransactions}
              />
            </div>
          </section>

          <FinancialConditionCard
            condition={financialCondition}
            expense={expense}
            limit={profile?.monthlyLimit ?? null}
            loading={profileLoading || (!profile && !profileError)}
            error={profileError}
          />

          <section className="summary-grid">
            <article className="summary-card opening-balance-card">
              <div className="summary-label">
                Saldo awal
                <span className="metric-icon net"><Wallet size={18} /></span>
              </div>
              <input
                className="opening-balance-input"
                type="number"
                step="1"
                value={openingBalanceInput}
                onChange={(event) => setOpeningBalanceInput(event.target.value)}
                aria-label="Saldo awal bulan"
                disabled={loadingOpeningBalance || savingOpeningBalance}
              />
              <div className="opening-balance-actions">
                <button type="button" className="export-button" onClick={() => void handleSaveOpeningBalance()} disabled={loadingOpeningBalance || savingOpeningBalance}>
                  Simpan saldo awal
                </button>
                <button
                  type="button"
                  className="export-button"
                  onClick={() => void handleUseAutomaticOpeningBalance()}
                  disabled={!openingBalanceIsManual || loadingOpeningBalance || savingOpeningBalance}
                  title={openingBalanceIsManual ? "Hapus nilai manual dan pakai saldo akhir bulan sebelumnya" : "Saldo awal sudah otomatis"}
                >
                  Pakai otomatis
                </button>
              </div>
              <small>
                {loadingOpeningBalance
                  ? "Memuat saldo awal…"
                  : openingBalanceIsManual
                    ? `Disimpan manual untuk bulan ini. Tekan Pakai otomatis untuk memakai saldo akhir ${previousMonthLabel}.`
                    : `Otomatis dari saldo akhir ${previousMonthLabel}. Bisa diubah manual lalu disimpan.`}
              </small>
            </article>

            <article className="summary-card">
              <div className="summary-label">
                Total pemasukan
                <span className="metric-icon income">
                  <ArrowDownLeft size={18} />
                </span>
              </div>
              <strong>{currency.format(income)}</strong>
              <small>Bulan terpilih</small>
            </article>

            <article className="summary-card">
              <div className="summary-label">
                Total pengeluaran
                <span className="metric-icon expense">
                  <ArrowUpRight size={18} />
                </span>
              </div>
              <strong>{currency.format(expense)}</strong>
              <small>Bulan terpilih</small>
            </article>

            <article className="summary-card balance-card">
              <div className="summary-label">
                Saldo akhir
                <span className="metric-icon net">
                  <Wallet size={18} />
                </span>
              </div>
              <strong>{currency.format(balance)}</strong>
              <small>Saldo awal + pemasukan - pengeluaran</small>
            </article>
          </section>

          <section className="content-grid">
            <div className="content-column">
              <article className="panel form-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Tambah transaksi</h2>
                    <p>Isi detail transaksi baru.</p>
                  </div>
                  <span className="heading-icon">
                    <Plus size={19} />
                  </span>
                </div>

                <form className="stack-form" onSubmit={handleAdd}>
                  <div className="segmented">
                    <button
                      type="button"
                      className={
                        draft.tipe === "pengeluaran"
                          ? "selected expense-choice"
                          : ""
                      }
                      onClick={() => handleDraftTypeChange("pengeluaran")}
                    >
                      Pengeluaran
                    </button>

                    <button
                      type="button"
                      className={
                        draft.tipe === "pemasukan"
                          ? "selected income-choice"
                          : ""
                      }
                      onClick={() => handleDraftTypeChange("pemasukan")}
                    >
                      Pemasukan
                    </button>
                  </div>

                  <label>
                    Tanggal
                    <input
                      type="date"
                      required
                      value={draft.tanggal}
                      onChange={(e) =>
                        setDraft({ ...draft, tanggal: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Jumlah (Rp)
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      required
                      value={draft.jumlah}
                      onChange={(e) =>
                        setDraft({ ...draft, jumlah: e.target.value })
                      }
                      placeholder="Contoh: 50000"
                    />
                  </label>

                  <label>
                    Deskripsi
                    <input
                      maxLength={500}
                      required
                      value={draft.deskripsi}
                      onChange={(e) =>
                        setDraft({ ...draft, deskripsi: e.target.value })
                      }
                      placeholder="Contoh: Makan siang"
                    />
                  </label>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label htmlFor="add-transaction-category">Kategori</label>
                      <Link
                        className="category-manage-link"
                        href={`/profil#kategori-${draft.tipe}`}
                        title="Kelola kategori di profil"
                      >
                        <Pencil size={12} aria-hidden="true" />
                        Kelola
                      </Link>
                    </div>
                    <select
                      id="add-transaction-category"
                      value={draft.kategori}
                      onChange={(e) =>
                        setDraft({ ...draft, kategori: e.target.value })
                      }
                      disabled={categoriesLoading}
                    >
                      {draftCategoryOptions.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  {categoriesError && (
                    <p className="notice error">
                      Daftar kategori gagal dimuat: {categoriesError}. Memakai
                      kategori default.
                    </p>
                  )}

                  {error && <p className="notice error">{error}</p>}
                  {message && <p className="notice success">{message}</p>}

                  <button
                    className="primary-button"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? (
                      "Menyimpan…"
                    ) : (
                      <>
                        <Plus size={17} /> Simpan transaksi
                      </>
                    )}
                  </button>
                </form>
              </article>

              <TelegramSettings session={session} />
            </div>

            <article className="panel transactions-panel">
              <div className="panel-heading transaction-heading">
                <div>
                  <h2>Riwayat transaksi</h2>
                  <p>
                    {summary?.jumlahTransaksi ?? visibleTransactions.length}{" "}
                    transaksi pada periode terpilih
                  </p>
                </div>

                <button
                  className="icon-button refresh-button"
                  onClick={() => void loadTransactions()}
                  disabled={loading}
                  title="Muat ulang"
                  aria-label="Muat ulang"
                >
                  <RefreshCw
                    size={17}
                    className={loading ? "spin" : ""}
                  />
                </button>
              </div>

              <div className="filters">
                {(["semua", "pemasukan", "pengeluaran"] as const).map(
                  (filter) => (
                    <button
                      key={filter}
                      className={
                        typeFilter === filter ? "active-filter" : ""
                      }
                      onClick={() => {
                        setTypeFilter(filter);
                        setPage(1);
                      }}
                    >
                      {filter === "semua"
                        ? "Semua"
                        : filter === "pemasukan"
                          ? "Pemasukan"
                          : "Pengeluaran"}
                    </button>
                  )
                )}
              </div>

              {editingTransaction && (
                <form className="edit-transaction-form stack-form" onSubmit={handleSaveEdit}>
                  <div className="edit-form-heading">
                    <div>
                      <h3>Edit transaksi</h3>
                      <p>Perubahan akan disimpan ke database Supabase.</p>
                    </div>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={handleEditCancel}
                      disabled={updatingTransaction}
                      aria-label="Tutup form edit"
                      title="Tutup"
                    >
                      ×
                    </button>
                  </div>

                  <div className="segmented" role="group" aria-label="Tipe transaksi">
                    <button
                      type="button"
                      className={
                        editDraft.tipe === "pengeluaran"
                          ? "selected expense-choice"
                          : ""
                      }
                      onClick={() => handleEditTypeChange("pengeluaran")}
                      disabled={updatingTransaction}
                    >
                      Pengeluaran
                    </button>
                    <button
                      type="button"
                      className={
                        editDraft.tipe === "pemasukan"
                          ? "selected income-choice"
                          : ""
                      }
                      onClick={() => handleEditTypeChange("pemasukan")}
                      disabled={updatingTransaction}
                    >
                      Pemasukan
                    </button>
                  </div>

                  <label>
                    Tanggal
                    <input
                      type="date"
                      required
                      value={editDraft.tanggal}
                      onChange={(event) => setEditDraft({ ...editDraft, tanggal: event.target.value })}
                    />
                  </label>

                  <label>
                    Jumlah (Rp)
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      required
                      value={editDraft.jumlah}
                      onChange={(event) => setEditDraft({ ...editDraft, jumlah: event.target.value })}
                    />
                  </label>

                  <label>
                    Deskripsi
                    <input
                      maxLength={500}
                      required
                      value={editDraft.deskripsi}
                      onChange={(event) => setEditDraft({ ...editDraft, deskripsi: event.target.value })}
                    />
                  </label>

                  <div className="field-group">
                    <div className="field-label-row">
                      <label htmlFor="edit-transaction-category">Kategori</label>
                      <Link
                        className="category-manage-link"
                        href={`/profil#kategori-${editDraft.tipe}`}
                        title="Kelola kategori di profil"
                      >
                        <Pencil size={12} aria-hidden="true" />
                        Kelola
                      </Link>
                    </div>
                    <select
                      id="edit-transaction-category"
                      value={editDraft.kategori}
                      onChange={(event) =>
                        setEditDraft({
                          ...editDraft,
                          kategori: event.target.value,
                        })
                      }
                      disabled={updatingTransaction || categoriesLoading}
                    >
                      {editCategoryOptions.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  {categoriesError && (
                    <p className="notice error">
                      Daftar kategori gagal dimuat: {categoriesError}. Memakai
                      kategori default.
                    </p>
                  )}

                  {error && <p className="notice error">{error}</p>}
                  <div className="edit-form-actions">
                    <button type="button" className="export-button" onClick={handleEditCancel} disabled={updatingTransaction}>
                      Batal
                    </button>
                    <button type="submit" className="primary-button" disabled={updatingTransaction}>
                      {updatingTransaction ? "Menyimpan perubahan…" : "Simpan perubahan"}
                    </button>
                  </div>
                </form>
              )}

              {loading && transactions.length === 0 ? (
                <div className="empty-state">
                  <span className="spinner" /> Memuat transaksi…
                </div>
              ) : visibleTransactions.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">
                    <Wallet size={23} />
                  </span>
                  <strong>Belum ada transaksi</strong>
                  <p>
                    Transaksi untuk bulan dan filter ini akan muncul di sini.
                  </p>
                </div>
              ) : (
                <div className="transaction-list">
                  {pagedTransactions.map((item) => (
                    <div className="transaction-row" key={item.id}>
                      <span className={`transaction-icon ${item.tipe}`}>
                        {item.tipe === "pemasukan" ? (
                          <ArrowDownLeft size={18} />
                        ) : (
                          <ArrowUpRight size={18} />
                        )}
                      </span>

                      <div className="transaction-description">
                        <strong>{item.deskripsi}</strong>
                        <span>
                          {new Date(
                            `${item.tanggal}T00:00:00`
                          ).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}{" "}
                          · {item.kategori}
                        </span>
                      </div>

                      <div className="transaction-amount">
                        <strong
                          className={
                            item.tipe === "pemasukan"
                              ? "amount-income"
                              : "amount-expense"
                          }
                        >
                          {item.tipe === "pemasukan" ? "+" : "−"}
                          {currency.format(Number(item.jumlah))}
                        </strong>

                        <div className="transaction-actions">
                          <button
                            className="edit-button"
                            onClick={() => handleEditOpen(item)}
                            title="Edit transaksi"
                            aria-label={`Edit ${item.deskripsi}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="delete-button"
                            onClick={() => void handleDelete(item)}
                            title="Hapus transaksi"
                            aria-label={`Hapus ${item.deskripsi}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {visibleTransactions.length > 0 && totalPages > 1 && (
                <div className="transaction-pagination">
                  <nav
                    className="pagination-controls"
                    aria-label="Navigasi halaman riwayat transaksi"
                  >
                    <button
                      type="button"
                      className="pagination-button"
                      onClick={() => goToPage(1)}
                      disabled={currentPage === 1}
                      title="Halaman pertama"
                      aria-label="Halaman pertama"
                    >
                      <SkipBack size={15} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="pagination-button"
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      title="Halaman sebelumnya"
                      aria-label="Halaman sebelumnya"
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>

                    {pageWindow.map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        className={
                          pageNumber === currentPage
                            ? "pagination-button active"
                            : "pagination-button"
                        }
                        onClick={() => goToPage(pageNumber)}
                        aria-label={`Halaman ${pageNumber}`}
                        aria-current={
                          pageNumber === currentPage ? "page" : undefined
                        }
                      >
                        {pageNumber}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="pagination-button"
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      title="Halaman berikutnya"
                      aria-label="Halaman berikutnya"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="pagination-button"
                      onClick={() => goToPage(totalPages)}
                      disabled={currentPage === totalPages}
                      title="Halaman terakhir"
                      aria-label="Halaman terakhir"
                    >
                      <SkipForward size={15} aria-hidden="true" />
                    </button>
                  </nav>
                </div>
              )}
            </article>
          </section>
        </>
      )}

      <SiteFooter />

      {emailConfirmedPopup && (
        <div
          className="popup-backdrop"
          role="presentation"
          onClick={() => setEmailConfirmedPopup(false)}
        >
          <div
            className="popup-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="email-confirmed-title"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="popup-icon" aria-hidden="true">
              <Check size={22} />
            </span>
            <h2 id="email-confirmed-title">
              Terimakasih sudah konfirmasi email
            </h2>
            <button
              type="button"
              className="primary-button"
              onClick={() => setEmailConfirmedPopup(false)}
              autoFocus
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
