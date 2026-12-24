"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { getRevenueOverview } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { RevenueRow } from "@/lib/supabase/types";

export default function RevenuePanel() {
  const { t } = useT();
  const [rows, setRows] = useState<RevenueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    getRevenueOverview().then((r) => { if (alive) setRows(r); }).catch((e) => { if (alive) setErr((e as Error).message); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (loading) return <div className="grid place-items-center rounded-xl bg-surface-container-lowest p-10"><Loader2 className="size-6 animate-spin text-on-surface-variant" /></div>;
  if (err) return <p className="rounded-xl bg-error-container p-4 text-sm text-on-error-container">{err}</p>;

  const totals = rows.reduce((a, r) => ({ dig: a.dig + r.digital_pkr, cash: a.cash + r.cash_riders, board: a.board + r.digital_boardings }), { dig: 0, cash: 0, board: 0 });

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {[[t("digitalRevenue"), `${t("rs")} ${totals.dig.toLocaleString()}`], [t("digitalBoardings"), totals.board], [t("cashRidersTotal"), totals.cash]].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3 text-center">
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{l}</p>
            <p className="font-headline text-lg font-bold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="border-b border-outline-variant font-label text-xs uppercase text-on-surface-variant">
            <th className="p-3 text-start">{t("mBus")}</th><th className="p-3 text-start">{t("crew")}</th>
            <th className="p-3 text-end">{t("digitalBoardings")}</th><th className="p-3 text-end">{t("digitalRevenue")}</th>
            <th className="p-3 text-end">{t("cashRiders")}</th><th className="p-3 text-end">{t("cashShare")}</th><th className="p-3 text-start"></th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bus_number} className="border-b border-outline-variant last:border-0">
                <td className="p-3 font-semibold">{r.bus_number}<span className="ms-1 font-label text-[10px] text-on-surface-variant">{r.route_code}</span></td>
                <td className="p-3 text-xs">{r.crew ?? "—"}</td>
                <td className="p-3 text-end tabular-nums">{r.digital_boardings}</td>
                <td className="p-3 text-end font-semibold tabular-nums">{t("rs")} {r.digital_pkr.toLocaleString()}</td>
                <td className="p-3 text-end tabular-nums">{r.cash_riders}</td>
                <td className="p-3 text-end tabular-nums">{r.cash_share_pct}%</td>
                <td className="p-3">{r.review && <span className="rounded-md bg-warning-container px-2 py-0.5 font-label text-[10px] font-bold text-on-warning-container">{t("pleaseReview")}</span>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="p-6 text-center text-on-surface-variant">{t("loading")}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="font-label text-[10px] text-on-surface-variant">{t("revenueNote")}</p>
    </div>
  );
}
