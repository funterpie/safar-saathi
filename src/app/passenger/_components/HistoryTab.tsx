"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { PointEntry } from "@/lib/supabase/types";

export default function HistoryTab({ refreshKey }: { refreshKey: number }) {
  const { t } = useT();
  const [rows, setRows] = useState<PointEntry[] | null>(null);

  useEffect(() => {
    let alive = true;
    supabase.from("point_entries").select("*").order("created_at", { ascending: false }).limit(50)
      .then(({ data }) => { if (alive) setRows((data ?? []) as PointEntry[]); });
    return () => { alive = false; };
  }, [refreshKey]);

  const label = (ty: PointEntry["type"]) => ty === "topup" ? t("topup") : ty === "fare" ? t("fare") : ty === "bonus" ? t("bonus") : ty;

  if (!rows) return <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />;
  if (!rows.length) return <p className="rounded-2xl bg-slate-100 p-4">{t("noHistory")}</p>;
  return (
    <ul className="flex flex-col divide-y rounded-2xl border">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between p-3">
          <div>
            <p className="font-medium">{label(r.type)}</p>
            <p className="text-xs text-slate-500">{new Date(r.created_at).toLocaleString()}</p>
          </div>
          <div className="text-end"><span className={`text-lg font-bold ${r.amount >= 0 ? "text-green-600" : "text-red-600"}`}>{r.amount > 0 ? "+" : ""}{Number(r.amount).toFixed(2)}</span>{r.pkr != null && <p className="text-xs text-slate-500">{t("rs")} {Math.abs(Number(r.pkr))}{r.method === "cash_agent" ? " · cash agent" : r.method && r.method !== "fare" && r.method !== "bonus" ? ` · ${r.method}` : ""}</p>}</div>
        </li>
      ))}
    </ul>
  );
}
