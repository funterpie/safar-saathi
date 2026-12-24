"use client";
import { useEffect, useState } from "react";
import { Clock, MapPin } from "lucide-react";
import { getEta, getTraffic, listBuses } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { EtaRow, Route, Stop, TrafficPoint } from "@/lib/supabase/types";

const DOT = { free: "bg-success", slow: "bg-warning", jam: "bg-error" } as const;
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const plannedHHMM = (t: string) => t.slice(0, 5);

/** All stations of a route with live traffic colour, and bus arrival times (ETA) for the tapped station. */
export default function StationsPanel() {
  const { t } = useT();
  const [routes, setRoutes] = useState<Route[]>([]);
  const [routeId, setRouteId] = useState("");
  const [stops, setStops] = useState<Stop[]>([]);
  const [traffic, setTraffic] = useState<Record<string, TrafficPoint>>({});
  const [sel, setSel] = useState("");
  const [eta, setEta] = useState<{ key: string; rows: EtaRow[] } | null>(null);
  const [pinkIds, setPinkIds] = useState<Set<string>>(new Set());
  useEffect(() => { let alive = true; listBuses().then((bs) => { if (alive) setPinkIds(new Set(bs.filter((b) => b.service === "pink").map((b) => b.id))); }).catch(() => {}); return () => { alive = false; }; }, []);

  useEffect(() => {
    let alive = true;
    supabase.from("routes").select("*").order("code").then(({ data }) => {
      if (!alive) return; const rs = (data ?? []) as Route[]; setRoutes(rs); setRouteId((cur) => cur || rs[0]?.id || "");
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!routeId) return;
    let alive = true;
    const loadTraffic = () => getTraffic(routeId).then((rows) => { if (alive) setTraffic(Object.fromEntries(rows.map((r) => [r.stop_id, r]))); }).catch(() => {});
    supabase.from("stops").select("*").eq("route_id", routeId).order("seq").then(({ data }) => { if (alive) setStops((data ?? []) as Stop[]); });
    loadTraffic();
    const iv = setInterval(loadTraffic, 30000);
    return () => { alive = false; clearInterval(iv); };
  }, [routeId]);

  useEffect(() => {
    if (!sel) return;
    let alive = true;
    const load = () => getEta(sel).then((rows) => { if (alive) setEta({ key: sel, rows }); }).catch(() => { if (alive) setEta({ key: sel, rows: [] }); });
    load();
    const iv = setInterval(load, 20000);
    return () => { alive = false; clearInterval(iv); };
  }, [sel]);

  const rows = eta?.key === sel ? eta.rows : null;
  return (
    <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-label text-xs uppercase text-on-surface-variant">{t("stationsTitle")}</p>
        <select value={routeId} onChange={(e) => { setRouteId(e.target.value); setSel(""); }} className="rounded-md border border-outline-variant bg-surface px-2 py-1 font-label text-xs">
          {routes.map((r) => <option key={r.id} value={r.id}>{r.code}</option>)}
        </select>
      </div>
      <p className="mb-2 text-xs text-on-surface-variant">{t("chooseStation")}</p>
      <ul className="max-h-80 overflow-y-auto rounded-lg border border-outline-variant">
        {stops.map((s) => {
          const tr = traffic[s.id]; const open = sel === s.id;
          return (
            <li key={s.id} className="border-b border-outline-variant last:border-0">
              <button onClick={() => setSel(open ? "" : s.id)} className={`flex min-h-12 w-full items-center gap-3 px-3 text-start ${open ? "bg-secondary-container/40" : ""}`}>
                <span className={`size-2.5 shrink-0 rounded-full ${tr ? DOT[tr.level] : "bg-outline-variant"}`} title={tr ? `${tr.avg_kmh} km/h (${t(tr.source === "live" ? "live" : "estimate")})` : ""} />
                <span className="flex-1"><span className="font-semibold">{s.seq}. {s.name}</span>{s.km != null && <span className="ms-2 font-label text-xs text-on-surface-variant">{Number(s.km).toFixed(1)} {t("km")}</span>}</span>
                <MapPin className="size-4 text-on-surface-variant" />
              </button>
              {open && (
                <div className="bg-surface px-3 py-2 text-sm">
                  {!rows && <div className="h-8 animate-pulse rounded bg-surface-container" />}
                  {rows && !rows.length && <p className="text-on-surface-variant">{t("noBusesComing")}</p>}
                  {rows?.map((r) => (
                    <div key={r.bus_id} className="flex items-center justify-between py-1">
                      <span className="font-semibold">{r.bus_number}{pinkIds.has(r.bus_id) && <span className="ms-1 rounded bg-pink-100 px-1 text-[10px] font-semibold text-pink-800">♀ Pink</span>}<span className="ms-2 font-label text-xs font-normal text-on-surface-variant">{r.stops_away} {t("stops")}</span></span>
                      {r.status === "idle" && r.planned_time
                        ? <span className="flex items-center gap-1 text-on-surface-variant"><Clock className="size-4" />{t("scheduledAt")} {plannedHHMM(r.planned_time)}</span>
                        : <span className="flex items-center gap-1 font-semibold"><Clock className="size-4" />{t("arrivesIn")} {Math.round(r.minutes)} {t("minShort")} · {hhmm(r.eta_time)}<span className={`ms-1 size-2 rounded-full ${DOT[r.level]}`} /></span>}
                    </div>
                  ))}
                  {rows && rows.length > 0 && <p className="mt-1 font-label text-[11px] text-on-surface-variant">{t("etaNote")}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
