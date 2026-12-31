"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ExternalLink,
  RefreshCw,
  Send,
  Unlink,
} from "lucide-react";

type TelegramStatus = {
  configured: boolean;
  connected: boolean;
  botUsername?: string;
  username?: string | null;
  firstName?: string | null;
  linkedAt?: string | null;
};

type ActionState = "linking" | "unlinking" | "refreshing" | null;

function isTelegramStatus(value: unknown): value is TelegramStatus {
  return Boolean(
    value &&
      typeof value === "object" &&
      "configured" in value &&
      typeof (value as { configured?: unknown }).configured === "boolean" &&
      "connected" in value &&
      typeof (value as { connected?: unknown }).connected === "boolean"
  );
}

function formatLinkedAt(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatExpiry(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TelegramSettings({ session }: { session: Session }) {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<ActionState>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  const [linkExpiresAt, setLinkExpiresAt] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);

  const sessionRef = useRef(session);
  const mountedRef = useRef(true);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadStatus = useCallback(async (silent = false) => {
    const accessToken = sessionRef.current?.access_token;
    if (!accessToken) return;

    if (!silent) {
      setLoading(true);
      setError("");
    }

    try {
      const response = await fetch("/api/telegram/link", {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => null);

      if (!mountedRef.current) return;

      if (!response.ok) {
        if (!silent) {
          const apiError =
            body && typeof body === "object" && "error" in body
              ? String((body as { error?: unknown }).error ?? "")
              : "";
          setError(apiError || "Status Telegram gagal dimuat. Coba lagi beberapa saat.");
        }
        return;
      }

      if (isTelegramStatus(body)) {
        setStatus(body);
        if (body.connected) {
          setLinkUrl(null);
          setLinkExpiresAt(null);
        }
      }
    } catch {
      if (mountedRef.current && !silent) {
        setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
      }
    } finally {
      if (mountedRef.current && !silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadStatus(false);
  }, [session.access_token, loadStatus]);

  // Refresh status when the user returns from Telegram or refocuses the tab.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void loadStatus(true);
      }
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadStatus]);

  // While a link is pending, poll quietly so the connected state appears even
  // if the browser window stays open beside Telegram.
  useEffect(() => {
    if (!linkUrl || status?.connected) return;
    const interval = window.setInterval(() => {
      void loadStatus(true);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [linkUrl, status?.connected, loadStatus]);

  async function handleCreateLink() {
    const accessToken = sessionRef.current?.access_token;
    if (!accessToken) {
      setError("Sesi tidak valid. Silakan masuk kembali.");
      return;
    }

    setAction("linking");
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/telegram/link", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const apiError =
          body && typeof body === "object" && "error" in body
            ? String((body as { error?: unknown }).error ?? "")
            : "";
        setError(apiError || "Tautan Telegram gagal dibuat. Coba lagi beberapa saat.");
        return;
      }

      const data = body as { url?: unknown; expiresAt?: unknown };
      if (typeof data.url !== "string" || typeof data.expiresAt !== "string") {
        setError("Respons server tidak valid. Coba lagi beberapa saat.");
        return;
      }

      setLinkUrl(data.url);
      setLinkExpiresAt(data.expiresAt);
      setMessage("Tautan siap. Tekan Start di Telegram untuk menghubungkan akun.");

      // Best-effort auto-open. The visible "Buka Telegram" button remains as a
      // fallback when the browser blocks this popup.
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      if (mountedRef.current) setAction(null);
    }
  }

  async function handleDisconnect() {
    const accessToken = sessionRef.current?.access_token;
    if (!accessToken) {
      setError("Sesi tidak valid. Silakan masuk kembali.");
      return;
    }

    if (
      !window.confirm(
        "Putuskan koneksi Telegram? Bot tidak akan mencatat transaksi atau mengirim pengingat harian ke akun Telegram ini sampai dihubungkan lagi."
      )
    ) {
      return;
    }

    setAction("unlinking");
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/telegram/link", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const apiError =
          body && typeof body === "object" && "error" in body
            ? String((body as { error?: unknown }).error ?? "")
            : "";
        setError(apiError || "Koneksi Telegram gagal diputus. Coba lagi beberapa saat.");
        return;
      }

      setStatus((current) =>
        current
          ? { ...current, connected: false, username: null, firstName: null, linkedAt: null }
          : current
      );
      setLinkUrl(null);
      setLinkExpiresAt(null);
      setHintOpen(false);
      setMessage(
        "Koneksi Telegram diputus. Bot tidak lagi mencatat transaksi atau mengirim pengingat harian ke akun tersebut."
      );
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      if (mountedRef.current) setAction(null);
    }
  }

  const connected = Boolean(status?.configured && status.connected);
  const configured = Boolean(status?.configured);
  const accountLabel = status?.username
    ? `@${status.username}`
    : status?.firstName || "Akun Telegram";
  const linkedAt = formatLinkedAt(status?.linkedAt);
  const expiryTime = formatExpiry(linkExpiresAt);

  return (
    <div className="telegram-section">
      <section className="panel telegram-panel" aria-labelledby="telegram-heading">
        <div className="telegram-panel-heading">
          <div className="telegram-title">
            <span className="heading-icon telegram-icon">
              <Send size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 id="telegram-heading">Telegram</h2>
              <p>
                Catat pemasukan dan pengeluaran langsung dari chat Telegram, serta terima
                pengingat harian.
              </p>
            </div>
          </div>

          <div className="telegram-heading-actions">
            {configured && (
              <span className={`telegram-badge ${connected ? "connected" : ""}`}>
                {connected && <CheckCircle2 size={13} aria-hidden="true" />}
                {connected ? "Terhubung" : "Belum terhubung"}
              </span>
            )}
            <button
              type="button"
              className="icon-button"
              onClick={() => {
                setMessage("");
                setAction("refreshing");
                void loadStatus(false).finally(() => {
                  if (mountedRef.current) setAction(null);
                });
              }}
              disabled={loading || action !== null}
              title="Muat ulang status Telegram"
              aria-label="Muat ulang status Telegram"
            >
              <RefreshCw size={17} className={loading ? "spin" : ""} aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading && !status ? (
          <p className="telegram-muted">
            <span className="spinner" /> Memuat status Telegram…
          </p>
        ) : !configured ? (
          <p className="telegram-muted">
            Fitur Telegram belum dikonfigurasi di server. Pencatatan transaksi manual tetap
            dapat digunakan seperti biasa.
          </p>
        ) : (
          <div className="telegram-content">
            {!connected && (
              <div className="telegram-copy">
                <p>
                  Hubungkan akun Telegram pribadi Anda ke akun aplikasi ini. Setelah
                  terhubung, cukup kirim pesan seperti transaksi biasa. Bot juga mengirim
                  pengingat harian sekali sehari sekitar pukul 18.00 WITA.
                </p>
                <div className="telegram-example">
                  <code>belanja di alfamart 30rb</code>
                  <span aria-hidden="true">→</span>
                  <span>Pengeluaran · Belanja · Rp 30.000</span>
                </div>
                <ol className="telegram-help telegram-steps">
                  <li>Tekan <strong>Hubungkan Telegram</strong> untuk membuat tautan sekali pakai.</li>
                  <li>Tekan <strong>Start</strong> di Telegram. Tautan berlaku 10 menit.</li>
                  <li>Kembali ke halaman ini; status akan berubah menjadi Terhubung.</li>
                </ol>
              </div>
            )}

            <div className="telegram-action-box">
              {connected ? (
                <>
                  <div className="telegram-account">
                    <span>Terhubung sebagai</span>
                    <strong>{accountLabel}</strong>
                    {linkedAt && <small>Sejak {linkedAt}</small>}
                  </div>
                  <button
                    type="button"
                    className="export-button telegram-danger-button"
                    onClick={() => void handleDisconnect()}
                    disabled={action !== null}
                  >
                    <Unlink size={15} aria-hidden="true" />
                    {action === "unlinking" ? "Memutuskan…" : "Putuskan koneksi"}
                  </button>
                </>
              ) : linkUrl ? (
                <>
                  <p className="telegram-link-note">
                    Tekan Start di Telegram untuk menyelesaikan koneksi.
                    {expiryTime && <> Tautan berlaku sampai pukul {expiryTime}.</>}
                  </p>
                  <a
                    className="primary-button telegram-link-button"
                    href={linkUrl}
                    rel="noreferrer"
                  >
                    Buka Telegram <ExternalLink size={15} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className="export-button"
                    onClick={() => void handleCreateLink()}
                    disabled={action !== null}
                  >
                    {action === "linking" ? "Membuat tautan…" : "Buat tautan baru"}
                  </button>
                </>
              ) : (
                <>
                  <p className="telegram-link-note">
                    Tautan hanya bisa dipakai sekali dan terikat ke akun yang sedang masuk.
                  </p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => void handleCreateLink()}
                    disabled={action !== null}
                  >
                    <Send size={15} aria-hidden="true" />
                    {action === "linking" ? "Membuat tautan…" : "Hubungkan Telegram"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <div aria-live="polite">
          {error && <p className="notice error telegram-notice">{error}</p>}
          {message && !error && <p className="notice success telegram-notice">{message}</p>}
        </div>
      </section>

      {configured && connected && (
        <div className="panel telegram-hint">
          <button
            type="button"
            className="telegram-hint-toggle"
            aria-expanded={hintOpen}
            aria-controls="telegram-hint-content"
            onClick={() => setHintOpen((open) => !open)}
          >
            <span className="telegram-hint-title">
              <CircleHelp size={16} aria-hidden="true" />
              Petunjuk
            </span>
            <ChevronDown
              size={16}
              className="telegram-hint-chevron"
              aria-hidden="true"
            />
          </button>

          {hintOpen && (
            <div id="telegram-hint-content" className="telegram-copy telegram-hint-content">
              <p>
                Akun Telegram Anda sudah terhubung. Kirim pesan transaksi dari akun
                tersebut, lalu konfirmasi dengan tombol <strong>Simpan</strong>.
              </p>
              <ul className="telegram-help">
                <li>
                  Bot mengirim pengingat harian sekali sehari sekitar pukul 18.00 WITA.
                  Pengingat berisi ajakan mencatat, atau ucapan terima kasih jika sudah
                  mencatat hari itu.
                </li>
                <li>
                  Contoh: <code>belanja di alfamart 30rb</code>
                </li>
                <li>Bot menentukan tipe dan kategori secara otomatis tanpa AI.</li>
                <li>Draft yang belum dikonfirmasi kedaluwarsa setelah 15 menit.</li>
                <li>Edit atau hapus transaksi tersimpan lewat riwayat di halaman ini.</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
