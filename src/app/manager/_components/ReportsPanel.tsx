"use client";
import { useCallback, useEffect, useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { getFlaggedPassengers, updatePassengerReport } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";

interface Report {
  id: string; reporter_id: string; passenger_id: string | null; bus_id: string | null;
  category: string; text: string | null; status: "open" | "reviewing" | "resolved"; created_at: string;
}
interface Flagged { passenger_id: string; passenger_name: string; reports_30d: number; last_report: string; categories: string }

const STATUSES = ["open", "reviewing", "resolved"] as const;

export default function ReportsPanel({ names, onChanged }: { names: Record<string, string>; onChanged?: () => void }) {
  const { t } = useT();
  const [reports, setReports] = useState<Report[]>([]);
  const [flagged, setFlagged] = useState<Flagged[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const [{ data, error }, fl] = await Promise.all([
        supabase.from("passenger_reports").select("*").order("created_at", { ascending: false }).limit(100),
        getFlaggedPassengers().catch(() => [] as Flagged[]),
      ]);
      if (error) throw error;
      setReports((data ?? []) as Report[]);
      setFlagged(fl);
    } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { const first = setTimeout(load, 0); return () => clearTimeout(first); }, [load]);

  async function setStatus(id: string, status: Report["status"]) {
    try { await updatePassengerReport(id, status); load(); onChanged?.(); } catch (e) { setErr((e as Error).message); }
  }

  if (loading) return <div className="grid place-items-center rounded-xl bg-surface-container-lowest p-10"><Loader2 className="size-6 animate-spin text-on-surface-variant" /></div>;
  if (err) return <p className="rounded-xl bg-error-container p-4 text-sm text-on-error-container">{err}</p>;

  return (
    <div className="flex flex-col gap-4">
      {flagged.length > 0 && (
        <section className="rounded-xl border border-warning/50 bg-warning-container/50 p-3">
          <p className="mb-2 flex items-center gap-2 font-headline text-sm font-semibold text-on-warning-container"><Flag className="size-4" />{t("flaggedPassengers")}</p>
          <ul className="flex flex-col gap-1.5">
            {flagged.map((f) => (
              <li key={f.passenger_id} className="flex items-center justify-between rounded-lg bg-surface-container-lowest px-3 py-2 text-sm">
                <span className="font-semibold">{f.passenger_name}</span>
                <span className="font-label text-xs text-on-surface-variant">{f.reports_30d} {t("reportsIn30d")} · {f.categories}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-outline-variant font-label text-xs uppercase text-on-surface-variant">
            <th className="p-3 text-start">{t("reportedBy")}</th><th className="p-3 text-start">{t("passenger")}</th>
            <th className="p-3 text-start">{t("category")}</th><th className="p-3 text-start">{t("details")}</th>
            <th className="p-3 text-start">{t("status")}</th><th className="p-3 text-start">{t("actions")}</th>
          </tr></thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id} className={`border-b border-outline-variant last:border-0 ${r.status === "open" ? "bg-error-container/30" : ""}`}>
                <td className="p-3">{names[r.reporter_id] ?? "—"}</td>
                <td className="p-3 font-semibold">{r.passenger_id ? names[r.passenger_id] ?? r.passenger_id.slice(0, 8) : t("cashRider")}</td>
                <td className="p-3"><span className="rounded bg-surface-container px-2 py-0.5 font-label text-[10px] font-semibold capitalize">{r.category.replace("_", " ")}</span></td>
                <td className="max-w-[220px] p-3 text-xs text-on-surface-variant">{r.text ?? "—"}<span className="block text-[10px]">{new Date(r.created_at).toLocaleString()}</span></td>
                <td className="p-3"><span className={`rounded px-2 py-0.5 font-label text-[10px] font-bold uppercase ${r.status === "resolved" ? "bg-success-container text-on-success-container" : r.status === "reviewing" ? "bg-warning-container text-on-warning-container" : "bg-error-container text-on-error-container"}`}>{r.status}</span></td>
                <td className="p-3">
                  <div className="flex gap-1">
                    {STATUSES.map((st) => (
                      <button key={st} onClick={() => setStatus(r.id, st)} className={`min-h-8 rounded-md border px-2 text-[10px] font-semibold capitalize ${r.status === st ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>{st}</button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
            {!reports.length && <tr><td colSpan={6} className="p-6 text-center text-on-surface-variant">{t("mNoReports")}</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
