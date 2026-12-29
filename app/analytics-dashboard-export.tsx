"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  buildAnalyticsDashboardData,
  buildAnalyticsDashboardHtml,
} from "@/lib/analytics-dashboard";
import type { Transaction } from "@/lib/types";

type AnalyticsDashboardExportProps = {
  month: string;
  openingBalance: number;
  loadTransactions: () => Promise<Transaction[]>;
};

const TEMPLATE_URL = "/analytics-dashboard-template.html";

function currentTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function writeLoadingPage(tab: Window) {
  try {
    tab.document.open();
    tab.document.write(
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Menyiapkan Dashboard Analitik…</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f7fb;color:#182230;font-family:system-ui,sans-serif"><p style="font-size:15px">Menyiapkan dashboard analitik…</p></body></html>`
    );
    tab.document.close();
  } catch {
    // The tab can still be navigated after generation if writing the loading page fails.
  }
}

function downloadHtml(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AnalyticsDashboardExport({
  month,
  openingBalance,
  loadTransactions,
}: AnalyticsDashboardExportProps) {
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");

  async function generateDashboard() {
    setNotice("");
    setGenerating(true);

    // Open the tab synchronously inside the click handler so popup blockers allow it.
    let tab: Window | null = null;
    try {
      tab = window.open("", "_blank");
    } catch {
      tab = null;
    }
    if (tab) writeLoadingPage(tab);

    try {
      const [transactions, templateResponse] = await Promise.all([
        loadTransactions(),
        fetch(TEMPLATE_URL),
      ]);

      if (!templateResponse.ok) {
        throw new Error(
          `Template dashboard gagal dimuat (${templateResponse.status}).`
        );
      }

      const template = await templateResponse.text();
      const data = buildAnalyticsDashboardData({
        month,
        openingBalance,
        transactions,
        theme: currentTheme(),
      });
      const html = buildAnalyticsDashboardHtml(template, data);
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const filename = `dashboard-analitik-${month}.html`;

      if (!tab || tab.closed) {
        downloadHtml(blob, filename);
        setNotice(
          "Tab baru diblokir browser. Dashboard diunduh sebagai file HTML."
        );
        return;
      }

      const url = URL.createObjectURL(blob);

      try {
        tab.location.replace(url);
      } catch {
        URL.revokeObjectURL(url);
        downloadHtml(blob, filename);
        setNotice(
          "Tab baru tidak dapat dibuka. Dashboard diunduh sebagai file HTML."
        );
        return;
      }

      // Keep the Blob URL valid long enough for the new tab to finish loading and refresh.
      window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    } catch (error) {
      tab?.close();
      setNotice(
        `Gagal membuat dashboard analitik: ${
          error instanceof Error ? error.message : "kesalahan tidak diketahui"
        }`
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="analytics-export">
      <button
        className="export-button"
        type="button"
        onClick={() => void generateDashboard()}
        disabled={generating}
        aria-busy={generating}
      >
        <BarChart3 size={16} aria-hidden="true" />
        {generating ? "Menyiapkan…" : "Dashboard Analitik"}
      </button>
      {notice && (
        <p className="analytics-export-notice" role="alert">
          {notice}
        </p>
      )}
    </div>
  );
}
