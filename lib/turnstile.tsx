"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Cloudflare Turnstile widget (mode Managed/invisible).
 * Sitekey dibaca dari NEXT_PUBLIC_TURNSTILE_SITE_KEY. Bila kosong,
 * widget tidak dirender dan aplikasi tetap berjalan tanpa CAPTCHA
 * (berguna sebelum konfigurasi Cloudflare/Supabase selesai).
 *
 * Token-nya dikirim ke Supabase Auth (captchaToken), sehingga verifikasi
 * dilakukan Supabase terhadap Cloudflare memakai secret key di server.
 */

export const turnstileSiteKey =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

export const turnstileEnabled = Boolean(turnstileSiteKey);

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
          theme: "light" | "dark" | "auto";
          language: string;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
    onTurnstileLoad?: () => void;
  }
}

function loadTurnstileScript() {
  if (document.querySelector("script[data-turnstile]")) return;
  const script = document.createElement("script");
  script.src =
    "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit";
  script.async = true;
  script.defer = true;
  script.setAttribute("data-turnstile", "true");
  document.head.appendChild(script);
}

/**
 * Widget Turnstile. Token dilaporkan lewat onToken; resetSignal > 0
 * memicu reset widget (token lama tidak berlaku, token baru diminta).
 */
export function TurnstileBox({
  onToken,
  onReset,
  resetSignal,
  theme = "light",
}: {
  onToken: (token: string) => void;
  onReset: () => void;
  resetSignal: number;
  theme?: "light" | "dark";
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onResetRef = useRef(onReset);

  onTokenRef.current = onToken;
  onResetRef.current = onReset;

  useEffect(() => {
    if (!turnstileEnabled) return;

    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;

    const render = () => {
      if (cancelled) return;
      if (!window.turnstile || widgetIdRef.current !== null) return;

      widgetIdRef.current = window.turnstile.render(container, {
        sitekey: turnstileSiteKey,
        callback: (value: string) => onTokenRef.current(value),
        "expired-callback": () => onResetRef.current(),
        "error-callback": () => onResetRef.current(),
        theme,
        language: "id",
      });
    };

    if (window.turnstile) {
      render();
    } else {
      window.onTurnstileLoad = render;
      loadTurnstileScript();
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [theme]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current !== null && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetSignal]);

  if (!turnstileEnabled) return null;

  return (
    <div className="turnstile-row">
      <div ref={containerRef} />
      <small className="field-hint">
        Perlindungan bot oleh Cloudflare Turnstile.
      </small>
    </div>
  );
}
