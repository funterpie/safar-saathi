"use client";
import { useCallback, useEffect, useState } from "react";
import { commissionReport, settleCommission } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { CommissionRow } from "@/lib/supabase/types";

/** Who loaded how much cash, what they earned, and what is still unpaid. Payout happens outside the app; "Mark paid" closes it out. */
export default function CommissionPanel() {
  const { t } = useT();
  const [rows, setRows] = useState<CommissionRow[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(() => { commissionReport().then(setRows).catch((e) => setMsg((e as Error).message)); }, []);
  useEffect(() => { const first = setTimeout(load, 0); return () => clearTimeout(first); }, [load]);

  async function pay(r: CommissionRow) {
    try { const amt = await settleCommission(r.earner_id); setMsg(`${r.earner_name}: ${t("payoutDone")} (${t("rs")} ${amt})`); load(); } catch (e) { setMsg((e as Error).message); }
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl bg-surface-container-lowest p-3 text-sm text-on-surface-variant">{t("commissionNote")}</p>
      {msg && <p className="rounded-xl bg-success-container p-3 text-sm text-on-success-container">{msg}</p>}
      <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="border-b border-outline-variant font-label text-xs uppercase text-on-surface-variant">
            <th className="p-3 text-start">{t("earner")}</th><th className="p-3 text-start">{t("topupsCount")}</th><th className="p-3 text-start">{t("moneyLoaded")}</th>
            <th className="p-3 text-start">{t("fromBoardings")}</th><th className="p-3 text-start">{t("fromTopups")}</th><th className="p-3 text-start">{t("earned")}</th><th className="p-3 text-start">{t("pending")}</th><th className="p-3" />
          </tr></thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.earner_id} className="border-b border-outline-variant last:border-0">
                <td className="p-3 font-semibold">{r.earner_name}<span className="ms-2 font-label text-xs font-normal text-on-surface-variant">{r.role}</span></td>
                <td className="p-3 tabular-nums">{r.topups}</td><td className="p-3 tabular-nums">{r.topup_pkr}</td>
                <td className="p-3 tabular-nums">{r.boarding_commission}</td><td className="p-3 tabular-nums">{r.topup_commission}</td><td className="p-3 tabular-nums">{r.commission_pkr}</td><td className="p-3 font-semibold tabular-nums">{r.pending_pkr}</td>
                <td className="p-3 text-end">{Number(r.pending_pkr) > 0 && <button onClick={() => pay(r)} className="min-h-10 rounded-lg bg-primary px-3 font-label text-xs font-semibold text-on-primary">{t("markPaid")}</button>}</td>
              </tr>
            ))}
            {rows && !rows.length && <tr><td colSpan={8} className="p-6 text-center text-on-surface-variant">{t("noHistory")}</td></tr>}
            {!rows && <tr><td colSpan={8} className="p-6 text-center text-on-surface-variant">{t("loading")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
