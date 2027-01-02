"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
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
  Pencil,
  Plus,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import BrandMark from "../brand-mark";
import SiteFooter from "../site-footer";
import ThemeToggle from "../theme-toggle";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  CATEGORY_NAME_MAX_LENGTH,
  categoriesForType,
  describeCategoryError,
  fetchCategories,
  validateCategoryName,
  type Category,
} from "@/lib/categories";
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
import type { Profile, TransactionType } from "@/lib/types";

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

function CategoryPanel({
  tipe,
  title,
  description,
  categories,
  loading,
  userId,
  onRefresh,
}: {
  tipe: TransactionType;
  title: string;
  description: string;
  categories: Category[];
  loading: boolean;
  userId: string;
  onRefresh: () => Promise<void>;
}) {
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteState, setDeleteState] = useState<{
    categoryId: string;
    categoryName: string;
    usedCount: number;
    targetId: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) return;

    const validation = validateCategoryName(
      newName,
      categories.map((category) => category.name)
    );

    if (!validation.valid) {
      setError(validation.message);
      setSuccess("");
      return;
    }

    setAdding(true);
    setError("");
    setSuccess("");

    const { error: rpcError } = await supabase.rpc("create_category", {
      p_tipe: tipe,
      p_name: validation.name,
    });

    if (rpcError) {
      setError(describeCategoryError(rpcError));
    } else {
      setNewName("");
      setSuccess(`Kategori "${validation.name}" ditambahkan.`);
      await onRefresh();
    }

    setAdding(false);
  }

  function startEditing(category: Category) {
    setEditingId(category.id);
    setEditName(category.name);
    setDeleteState(null);
    setError("");
    setSuccess("");
  }

  function cancelEditing() {
    if (savingId !== null) return;
    setEditingId(null);
    setEditName("");
  }

  async function handleRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase || !editingId) return;

    const category = categories.find((item) => item.id === editingId);
    if (!category) return;

    const validation = validateCategoryName(
      editName,
      categories
        .filter((item) => item.id !== editingId)
        .map((item) => item.name)
    );

    if (!validation.valid) {
      setError(validation.message);
      setSuccess("");
      return;
    }

    if (validation.name === category.name) {
      setEditingId(null);
      setEditName("");
      return;
    }

    setSavingId(editingId);
    setError("");
    setSuccess("");

    const { error: rpcError } = await supabase.rpc("rename_category", {
      p_category_id: editingId,
      p_name: validation.name,
    });

    if (rpcError) {
      setError(describeCategoryError(rpcError));
    } else {
      setEditingId(null);
      setEditName("");
      setSuccess(
        `Kategori "${category.name}" diubah menjadi "${validation.name}". Transaksi lama ikut diperbarui.`
      );
      await onRefresh();
    }

    setSavingId(null);
  }

  async function performDelete(category: Category, reassignTo: string | null) {
    if (!supabase) return;

    setDeletingId(category.id);
    setError("");
    setSuccess("");

    const { error: rpcError } = await supabase.rpc("delete_category", {
      p_category_id: category.id,
      p_reassign_to: reassignTo,
    });

    if (rpcError) {
      setError(describeCategoryError(rpcError));
      setDeletingId(null);
      return;
    }

    setDeleteState(null);
    setSuccess(
      reassignTo
        ? `Kategori "${category.name}" dihapus dan transaksinya dipindahkan.`
        : `Kategori "${category.name}" dihapus.`
    );
    await onRefresh();
    setDeletingId(null);
  }

  async function handleDeleteClick(category: Category) {
    if (!supabase || categories.length <= 1) return;

    setDeletingId(category.id);
    setEditingId(null);
    setDeleteState(null);
    setError("");
    setSuccess("");

    const { count, error: countError } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("tipe", tipe)
      .eq("kategori", category.name);

    if (countError) {
      setError(`Gagal memeriksa pemakaian kategori: ${countError.message}`);
      setDeletingId(null);
      return;
    }

    if (!count) {
      if (window.confirm(`Hapus kategori "${category.name}"?`)) {
        await performDelete(category, null);
      } else {
        setDeletingId(null);
      }
      return;
    }

    const fallbackTarget = categories.find((item) => item.id !== category.id);
    setDeleteState({
      categoryId: category.id,
      categoryName: category.name,
      usedCount: count,
      targetId: fallbackTarget?.id ?? "",
    });
    setDeletingId(null);
  }

  async function handleConfirmDelete() {
    if (!deleteState || deletingId !== null) return;

    const category = categories.find(
      (item) => item.id === deleteState.categoryId
    );
    if (!category || !deleteState.targetId) return;

    await performDelete(category, deleteState.targetId);
  }

  const targetOptions = deleteState
    ? categories.filter((category) => category.id !== deleteState.categoryId)
    : [];

  return (
    <article
      className="panel profile-card category-card"
      id={`kategori-${tipe}`}
      aria-label={title}
    >
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <span className="heading-icon" aria-hidden="true">
          <Tags size={19} />
        </span>
      </div>

      <p className="profile-note">
        Mengganti nama kategori ikut memperbarui transaksi lama dengan tipe
        yang sama. Kategori yang masih dipakai harus memindahkan transaksinya
        sebelum dihapus.
      </p>

      {loading ? (
        <div className="center-state category-loading">
          <span className="spinner" /> Memuat kategori…
        </div>
      ) : (
        <>
          <ul className="category-list">
            {categories.map((category) => {
              const isEditing = editingId === category.id;
              const isSaving = savingId === category.id;
              const isDeleting = deletingId === category.id;
              const isLast = categories.length <= 1;

              return (
                <li className="category-item" key={category.id}>
                  {isEditing ? (
                    <form
                      className="category-edit-form"
                      onSubmit={handleRename}
                    >
                      <input
                        type="text"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        maxLength={CATEGORY_NAME_MAX_LENGTH}
                        aria-label={`Nama baru untuk ${category.name}`}
                        autoFocus
                        disabled={isSaving}
                      />
                      <button
                        type="submit"
                        className="category-action-button save"
                        disabled={isSaving}
                        aria-label="Simpan nama kategori"
                        title="Simpan"
                      >
                        {isSaving ? (
                          <span className="spinner" />
                        ) : (
                          <Check size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        className="category-action-button"
                        onClick={cancelEditing}
                        disabled={isSaving}
                        aria-label="Batal ubah nama"
                        title="Batal"
                      >
                        <X size={15} />
                      </button>
                    </form>
                  ) : (
                    <>
                      <span className="category-name">{category.name}</span>
                      <span className="category-item-actions">
                        <button
                          type="button"
                          className="category-action-button"
                          onClick={() => startEditing(category)}
                          disabled={
                            savingId !== null || deletingId !== null || adding
                          }
                          aria-label={`Ubah nama ${category.name}`}
                          title="Ubah nama"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="category-action-button danger"
                          onClick={() => void handleDeleteClick(category)}
                          disabled={
                            isLast ||
                            deletingId !== null ||
                            savingId !== null ||
                            adding
                          }
                          aria-label={`Hapus ${category.name}`}
                          title={
                            isLast
                              ? "Minimal harus ada satu kategori"
                              : "Hapus kategori"
                          }
                        >
                          {isDeleting ? (
                            <span className="spinner" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </span>
                    </>
                  )}
                </li>
              );
            })}
          </ul>

          {deleteState && (
            <div
              className="category-delete-box"
              role="group"
              aria-label={`Konfirmasi hapus kategori ${deleteState.categoryName}`}
            >
              <p>
                <strong>{deleteState.usedCount} transaksi</strong> memakai
                kategori <strong>{deleteState.categoryName}</strong>. Pindahkan
                transaksinya ke:
              </p>
              <div className="category-delete-controls">
                <select
                  value={deleteState.targetId}
                  onChange={(event) =>
                    setDeleteState({
                      ...deleteState,
                      targetId: event.target.value,
                    })
                  }
                  disabled={deletingId !== null}
                  aria-label="Kategori tujuan"
                >
                  {targetOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="export-button profile-danger-button"
                  onClick={() => void handleConfirmDelete()}
                  disabled={deletingId !== null || !deleteState.targetId}
                >
                  {deletingId !== null ? "Memproses…" : "Pindahkan & hapus"}
                </button>
                <button
                  type="button"
                  className="export-button"
                  onClick={() => setDeleteState(null)}
                  disabled={deletingId !== null}
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <form className="category-add-form" onSubmit={handleAdd}>
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={CATEGORY_NAME_MAX_LENGTH}
              placeholder="Tambah kategori baru"
              aria-label={`Nama kategori ${tipe} baru`}
              disabled={adding}
            />
            <button
              type="submit"
              className="export-button"
              disabled={adding || deletingId !== null || savingId !== null}
            >
              <Plus size={15} aria-hidden="true" />
              {adding ? "Menambah…" : "Tambah"}
            </button>
          </form>

          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="notice success" role="status">
              {success}
            </p>
          )}
        </>
      )}
    </article>
  );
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

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [hashTarget, setHashTarget] = useState<string | null>(null);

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

  useEffect(() => {
    if (!supabase || !session?.user.id) {
      setCategories([]);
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
        setCategoriesError(`Gagal memuat kategori: ${error}`);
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

  const refreshCategories = useCallback(async () => {
    if (!supabase || !session?.user.id) return;

    const { categories: nextCategories, error } = await fetchCategories(
      supabase,
      session.user.id
    );

    if (error) {
      setCategoriesError(`Gagal memuat kategori: ${error}`);
      return;
    }

    setCategories(nextCategories);
    setCategoriesError("");
  }, [session?.user.id]);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash === "kategori-pengeluaran" || hash === "kategori-pemasukan") {
      setHashTarget(hash);
    }
  }, []);

  useEffect(() => {
    if (!hashTarget || !authReady || !session) return;
    if (profileLoading || categoriesLoading) return;
    if (profileError || !profile || categoriesError) return;

    const target = document.getElementById(hashTarget);
    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "start" });
    setHashTarget(null);
  }, [
    hashTarget,
    authReady,
    session,
    profileLoading,
    categoriesLoading,
    profileError,
    profile,
    categoriesError,
  ]);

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
            Kelola username, limit pengeluaran bulanan, kategori transaksi, dan
            permintaan hapus akun.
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

          {categoriesError ? (
            <section
              className="panel profile-error-panel profile-categories-error"
              aria-label="Kategori transaksi"
            >
              <p className="notice error" role="alert">
                {categoriesError}
              </p>
              <p className="profile-note">
                Kembali ke <Link href="/">dashboard</Link> atau jalankan ulang{" "}
                <code>supabase/schema.sql</code> di Supabase SQL Editor.
              </p>
            </section>
          ) : (
            <>
              <CategoryPanel
                tipe="pengeluaran"
                title="Kategori pengeluaran"
                description="Dipakai pada pilihan kategori transaksi pengeluaran."
                categories={categoriesForType(categories, "pengeluaran")}
                loading={categoriesLoading}
                userId={session.user.id}
                onRefresh={refreshCategories}
              />
              <CategoryPanel
                tipe="pemasukan"
                title="Kategori pemasukan"
                description="Dipakai pada pilihan kategori transaksi pemasukan."
                categories={categoriesForType(categories, "pemasukan")}
                loading={categoriesLoading}
                userId={session.user.id}
                onRefresh={refreshCategories}
              />
            </>
          )}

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
