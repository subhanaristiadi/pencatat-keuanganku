"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  AtSign,
  Check,
  Copy,
  ExternalLink,
  Gauge,
  KeyRound,
  Mail,
  Trash2,
} from "lucide-react";
import BrandMark from "../brand-mark";
import SiteFooter from "../site-footer";
import ThemeToggle from "../theme-toggle";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  getUsernameCooldown,
  parseMonthlyLimitInput,
  USERNAME_CHANGE_COOLDOWN_DAYS,
  validateUsername,
} from "@/lib/profile";
import {
  PROFILE_COLUMNS,
  ProfileRow,
  parseProfileRow,
} from "@/lib/profile-data";
import { buildDeleteAccountRequest } from "@/lib/account-deletion";
import { formatRupiah } from "@/lib/currency";
import type { Profile } from "@/lib/types";

function formatDateTime(value: Date): string {
  return value.toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function describeUsernameUpdateError(error: {
  code?: string;
  message: string;
}): string {
  if (error.code === "23505") {
    return "Username sudah dipakai. Pilih username lain.";
  }

  if (error.message.includes("username_cooldown")) {
    return `Username hanya dapat diubah setiap ${USERNAME_CHANGE_COOLDOWN_DAYS} hari.`;
  }

  if (error.message.includes("username_required")) {
    return "Username tidak boleh kosong.";
  }

  if (error.code === "23514") {
    return "Username tidak memenuhi aturan. Gunakan 4–20 huruf, angka, atau garis bawah, dan diawali huruf.";
  }

  if (error.code === "42501") {
    return "Perubahan username ditolak. Pastikan skema database terbaru sudah dijalankan.";
  }

  return `Gagal menyimpan username: ${error.message}`;
}

export default function ProfileClient() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const [newUsername, setNewUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const [usernameSuccess, setUsernameSuccess] = useState("");

  const [limitInput, setLimitInput] = useState("");
  const [savingLimit, setSavingLimit] = useState(false);
  const [limitError, setLimitError] = useState("");
  const [limitSuccess, setLimitSuccess] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied">("idle");

  useEffect(() => {
    if (!supabase) {
      router.replace("/");
      return;
    }

    let alive = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setAuthReady(true);
      if (!data.session) router.replace("/");
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        if (!nextSession) router.replace("/");
      }
    );

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (authReady && !session) {
      router.replace("/");
    }
  }, [authReady, session, router]);

  useEffect(() => {
    if (!supabase || !session?.user.id) return;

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
      .then(({ data, error }) => {
        if (!active) return;

        if (error) {
          setProfile(null);
          setProfileError(`Gagal memuat profil: ${error.message}`);
        } else if (!data) {
          setProfile(null);
          setProfileError(
            "Profil tidak ditemukan. Pastikan skema database terbaru sudah dijalankan."
          );
        } else {
          const parsed = parseProfileRow(data as ProfileRow);
          setProfile(parsed);
          setLimitInput(
            parsed.monthlyLimit !== null ? String(parsed.monthlyLimit) : ""
          );
        }

        setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session?.user.id]);

  const email = session?.user.email ?? "";
  const cooldown = getUsernameCooldown(profile?.usernameChangedAt ?? null);
  const deleteRequest = useMemo(
    () =>
      buildDeleteAccountRequest({
        username: profile?.username ?? null,
        email,
      }),
    [profile?.username, email]
  );

  async function handleUsernameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !session?.user || !profile) return;

    setUsernameError("");
    setUsernameSuccess("");

    const validation = validateUsername(newUsername);
    if (!validation.valid) {
      setUsernameError(validation.message);
      return;
    }

    const nextUsername = validation.username;

    if (nextUsername === profile.username) {
      setUsernameError("Username baru sama dengan username saat ini.");
      return;
    }

    if (cooldown.locked && cooldown.availableAt) {
      setUsernameError(
        `Username dapat diubah lagi pada ${formatDateTime(cooldown.availableAt)}.`
      );
      return;
    }

    const emailAddress = session.user.email;
    if (!emailAddress) {
      setUsernameError(
        "Akun ini tidak memiliki alamat email untuk verifikasi kata sandi."
      );
      return;
    }

    if (!currentPassword) {
      setUsernameError(
        "Masukkan kata sandi Anda untuk mengonfirmasi perubahan username."
      );
      return;
    }

    setSavingUsername(true);

    try {
      const { data: available, error: availabilityError } = await supabase.rpc(
        "is_username_available",
        { p_username: nextUsername }
      );

      if (availabilityError) {
        setUsernameError(
          `Gagal memeriksa username: ${availabilityError.message}`
        );
        return;
      }

      if (!available) {
        setUsernameError("Username sudah dipakai. Pilih username lain.");
        return;
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: emailAddress,
        password: currentPassword,
      });

      if (verifyError) {
        setUsernameError(
          verifyError.message.toLowerCase() === "invalid login credentials"
            ? "Kata sandi salah."
            : `Gagal memverifikasi kata sandi: ${verifyError.message}`
        );
        return;
      }

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({ username: nextUsername })
        .eq("user_id", session.user.id)
        .select(PROFILE_COLUMNS)
        .single();

      if (updateError) {
        setUsernameError(describeUsernameUpdateError(updateError));
        return;
      }

      const updated = parseProfileRow(data as ProfileRow);
      setProfile(updated);
      setNewUsername("");
      setUsernameSuccess(
        `Username berhasil diubah menjadi @${updated.username}.`
      );
    } finally {
      setCurrentPassword("");
      setSavingUsername(false);
    }
  }

  async function handleLimitSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !session?.user.id) return;

    setLimitError("");
    setLimitSuccess("");

    const parsed = parseMonthlyLimitInput(limitInput);
    if (!parsed.valid) {
      setLimitError(parsed.message);
      return;
    }

    setSavingLimit(true);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .update({ monthly_limit: parsed.amount })
        .eq("user_id", session.user.id)
        .select(PROFILE_COLUMNS)
        .single();

      if (error) {
        setLimitError(`Gagal menyimpan limit: ${error.message}`);
        return;
      }

      const updated = parseProfileRow(data as ProfileRow);
      setProfile(updated);
      setLimitInput(String(updated.monthlyLimit ?? ""));
      setLimitSuccess("Limit pengeluaran bulanan berhasil disimpan.");
    } finally {
      setSavingLimit(false);
    }
  }

  async function handleClearLimit() {
    if (!supabase || !session?.user.id || !profile || profile.monthlyLimit === null) {
      return;
    }

    if (
      !window.confirm(
        "Hapus limit pengeluaran bulanan? Kondisi keuangan di dashboard akan berstatus \"Belum diatur\"."
      )
    ) {
      return;
    }

    setLimitError("");
    setLimitSuccess("");
    setSavingLimit(true);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .update({ monthly_limit: null })
        .eq("user_id", session.user.id)
        .select(PROFILE_COLUMNS)
        .single();

      if (error) {
        setLimitError(`Gagal menghapus limit: ${error.message}`);
        return;
      }

      const updated = parseProfileRow(data as ProfileRow);
      setProfile(updated);
      setLimitInput("");
      setLimitSuccess("Limit pengeluaran bulanan dihapus.");
    } finally {
      setSavingLimit(false);
    }
  }

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(deleteRequest.address);
      setCopyStatus("copied");
    } catch {
      window.prompt("Salin alamat email berikut:", deleteRequest.address);
    }
  }

  const topbar = (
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
        <Link className="info-app-link" href="/">
          <ArrowLeft size={15} aria-hidden="true" />
          Dashboard
        </Link>
      </div>
    </header>
  );

  if (!isSupabaseConfigured) {
    return (
      <main className="app-shell">
        {topbar}
        <div className="center-state">
          <span className="spinner" /> Mengalihkan ke halaman masuk…
        </div>
        <SiteFooter />
      </main>
    );
  }

  if (!authReady || !session) {
    return (
      <main className="app-shell">
        {topbar}
        <div className="center-state">
          <span className="spinner" />{" "}
          {authReady ? "Mengalihkan ke halaman masuk…" : "Memuat sesi…"}
        </div>
        <SiteFooter />
      </main>
    );
  }

  return (
    <main className="app-shell">
      {topbar}

      <section className="page-heading profile-heading">
        <div>
          <p className="eyebrow">PENGATURAN AKUN</p>
          <h1>Profil</h1>
          <p>
            Kelola username, limit pengeluaran bulanan, dan permintaan hapus
            akun.
          </p>
        </div>
        <span className="profile-email" title={email}>
          {email}
        </span>
      </section>

      {profileLoading || (!profile && !profileError) ? (
        <div className="center-state">
          <span className="spinner" /> Memuat profil…
        </div>
      ) : profileError || !profile ? (
        <section className="panel profile-error-panel">
          <p className="notice error" role="alert">
            {profileError || "Profil tidak ditemukan."}
          </p>
          <p className="profile-note">
            Kembali ke <Link href="/">dashboard</Link> atau jalankan ulang{" "}
            <code>supabase/schema.sql</code> di Supabase SQL Editor.
          </p>
        </section>
      ) : (
        <div className="profile-grid">
          <article className="panel profile-card">
            <div className="panel-heading">
              <div>
                <h2>Username</h2>
                <p>
                  Saat ini:{" "}
                  <strong>
                    {profile.username ? `@${profile.username}` : "Belum diatur"}
                  </strong>
                </p>
              </div>
              <span className="heading-icon" aria-hidden="true">
                <AtSign size={19} />
              </span>
            </div>

            {!profile.username && (
              <p className="profile-note">
                Akun Anda dibuat sebelum fitur username tersedia. Atur username
                untuk melengkapi profil.
              </p>
            )}

            {cooldown.locked && cooldown.availableAt && (
              <p className="profile-note warning">
                Username hanya dapat diubah setiap{" "}
                {USERNAME_CHANGE_COOLDOWN_DAYS} hari. Username dapat diubah lagi
                pada <strong>{formatDateTime(cooldown.availableAt)}</strong> (
                {cooldown.daysRemaining} hari lagi).
              </p>
            )}

            <form className="stack-form" onSubmit={handleUsernameSubmit}>
              <label>
                Username baru
                <input
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={4}
                  maxLength={20}
                  required
                  value={newUsername}
                  onChange={(event) =>
                    setNewUsername(event.target.value.toLowerCase())
                  }
                  placeholder="contoh: subhan_01"
                  disabled={cooldown.locked || savingUsername}
                />
                <small className="field-hint">
                  4–20 karakter: huruf, angka, dan garis bawah (_). Diawali
                  huruf.
                </small>
              </label>

              <label>
                <span className="profile-label">
                  <KeyRound size={13} aria-hidden="true" />
                  Kata sandi saat ini
                </span>
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  placeholder="Wajib untuk mengonfirmasi perubahan"
                  disabled={cooldown.locked || savingUsername}
                />
                <small className="field-hint">
                  Kata sandi diminta setiap kali Anda mengubah username.
                </small>
              </label>

              {usernameError && (
                <p className="notice error" role="alert">
                  {usernameError}
                </p>
              )}
              {usernameSuccess && (
                <p className="notice success" role="status">
                  {usernameSuccess}
                </p>
              )}

              <button
                className="primary-button"
                type="submit"
                disabled={cooldown.locked || savingUsername}
              >
                {savingUsername ? "Menyimpan…" : "Simpan username"}
              </button>
            </form>
          </article>

          <article className="panel profile-card">
            <div className="panel-heading">
              <div>
                <h2>Limit pengeluaran bulanan</h2>
                <p>
                  Saat ini:{" "}
                  <strong>
                    {profile.monthlyLimit !== null
                      ? formatRupiah(profile.monthlyLimit)
                      : "Belum diatur"}
                  </strong>
                </p>
              </div>
              <span className="heading-icon" aria-hidden="true">
                <Gauge size={19} />
              </span>
            </div>

            <p className="profile-note">
              Limit dipakai sebagai acuan <strong>Kondisi Keuangan</strong> di
              dashboard. Kondisi dihitung dari total pengeluaran bulan yang
              dipilih terhadap limit ini.
            </p>

            <form className="stack-form" onSubmit={handleLimitSubmit}>
              <label>
                Limit bulanan (Rp)
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  required
                  value={limitInput}
                  onChange={(event) => setLimitInput(event.target.value)}
                  placeholder="Contoh: 2000000"
                  disabled={savingLimit}
                />
                <small className="field-hint">
                  Bilangan bulat rupiah lebih dari 0. Berlaku untuk semua
                  kategori pengeluaran.
                </small>
              </label>

              {limitError && (
                <p className="notice error" role="alert">
                  {limitError}
                </p>
              )}
              {limitSuccess && (
                <p className="notice success" role="status">
                  {limitSuccess}
                </p>
              )}

              <div className="profile-actions">
                <button
                  className="primary-button"
                  type="submit"
                  disabled={savingLimit}
                >
                  {savingLimit ? "Menyimpan…" : "Simpan limit"}
                </button>
                {profile.monthlyLimit !== null && (
                  <button
                    type="button"
                    className="export-button profile-danger-button"
                    onClick={() => void handleClearLimit()}
                    disabled={savingLimit}
                  >
                    Hapus limit
                  </button>
                )}
              </div>
            </form>
          </article>

          <article className="panel profile-card profile-danger-card">
            <div className="panel-heading">
              <div>
                <h2>Request hapus akun</h2>
                <p>
                  Permintaan dikirim lewat email ke pengelola aplikasi.
                </p>
              </div>
              <span className="heading-icon danger" aria-hidden="true">
                <Trash2 size={19} />
              </span>
            </div>

            <p className="profile-note">
              Tombol di bawah membuka aplikasi email Anda dengan draft
              permintaan penghapusan akun.{" "}
              <strong>Akun tidak terhapus otomatis.</strong> Kami akan
              memverifikasi kepemilikan akun sebelum menghapus akun beserta data
              terkait.
            </p>
            <p className="profile-note">
              Subjek email: <code>{deleteRequest.subject}</code>
            </p>

            <div className="profile-actions profile-delete-actions">
              <a
                className="primary-button danger-button"
                href={deleteRequest.mailto}
              >
                <Mail size={17} aria-hidden="true" />
                Minta hapus akun
              </a>
              <a
                className="export-button"
                href={deleteRequest.gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} aria-hidden="true" />
                Buka di Gmail
              </a>
            </div>

            <div className="profile-fallback">
              <p>
                Jika tombol tidak membuka aplikasi email, kirim manual ke{" "}
                <strong>{deleteRequest.address}</strong>.
              </p>
              <button
                type="button"
                className="export-button"
                onClick={() => void handleCopyEmail()}
              >
                {copyStatus === "copied" ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
                {copyStatus === "copied"
                  ? "Alamat tersalin"
                  : "Salin alamat email"}
              </button>
            </div>
          </article>
        </div>
      )}

      <SiteFooter />
    </main>
  );
}
