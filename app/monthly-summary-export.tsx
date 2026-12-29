"use client";

import { Download } from "lucide-react";
import { Transaction } from "@/lib/types";
import { buildMonthlyReportXlsx } from "@/lib/monthly-report-xlsx";

type MonthlySummaryExportProps = {
  month: string;
  openingBalance: number;
  income: number;
  expense: number;
  balance: number;
  loadTransactions: () => Promise<Transaction[] | null>;
  exporting: boolean;
};

function downloadBlob(blob: Blob, filename: string) {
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

export default function MonthlySummaryExport({
  month,
  openingBalance,
  income,
  expense,
  balance,
  loadTransactions,
  exporting,
}: MonthlySummaryExportProps) {
  async function downloadXlsx() {
    const transactions = await loadTransactions();
    if (!transactions) return;

    const blob = buildMonthlyReportXlsx({
      month,
      openingBalance,
      income,
      expense,
      balance,
      transactions,
    });
    downloadBlob(blob, `laporan-keuangan-${month}.xlsx`);
  }

  return (
    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
      <button className="export-button" type="button" onClick={() => void downloadXlsx()} disabled={exporting}>
        <Download size={16} />
        Laporan Bulanan
      </button>
    </div>
  );
}
