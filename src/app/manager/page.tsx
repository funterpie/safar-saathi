"use client";
// Manager control room: fleet table, dispatch alerts, live map, complaints, driver scorecard, problems, delays.
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { AlertTriangle, CheckCircle2, LogOut, MapPin, Megaphone, Siren } from "lucide-react";
import {
  getDriverScorecard, listBuses, onTableChange, resolveRoadCut, sendNextBus, signOut, updateComplaint,
} from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useRequireRole } from "@/lib/useProfile";
import { useT, type Key } from "@/lib/i18n";
import type { Bus, BusStopTime, Complaint, DispatchAlert, DriverScore, Problem, Profile, RoadReport, Route, Stop, Trip } from "@/lib/supabase/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import type { MapMarker } from "@/components/ui/MapView";
import CommissionPanel from "./_components/CommissionPanel";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-xl bg-surface-container" /> });

type Tab = "fleet" | "map" | "complaints" | "drivers" | "commissions" | "problems" | "manage";
const TABS: { id: Tab; icon: string; key: Key }[] = [
  { id: "fleet", icon: "directions_bus", key: "mFleet" }, { id: "map", icon: "map", key: "mMap" },
  { id: "complaints", icon: "inbox", key: "mComplaints" }, { id: "drivers", icon: "verified_user", key: "mDrivers" },
  { id: "commissions", icon: "payments", key: "mCommissions" },
  { id: "problems", icon: "report", key: "mProblems" }, { id: "manage", icon: "settings", key: "mManage" },
];

const catLabel = (c: Complaint["category"]) => c.replace(/_/g, " ");
// planned_time is a time-of-day ("08:06:30"), not a timestamp: put it on today's date before comparing
const plannedDate = (tm: string) => { const [h, m, s] = tm.split(":"); const d = new Date(); d.setHours(Number(h), Number(m), Math.floor(Number(s) || 0), 0); return d; };

export default function ManagerPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const { profile, ready } = useRequireRole(["manager"]);
  const [tab, setTab] = useState<Tab>("fleet");
  const [buses, setBuses] = useState<Bus[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [alerts, setAlerts] = useState<DispatchAlert[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [roads, setRoads] = useState<RoadReport[]>([]);
  const [scores, setScores] = useState<DriverScore[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [times, setTimes] = useState<BusStopTime[]>([]);
  const [sosTrips, setSosTrips] = useState<Trip[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const [bs, { data: rs }, { data: al }, { data: cp }, { data: pr }, { data: ro }, sc, { data: st }, { data: bt }, { data: tr }, { data: pf }] = await Promise.all([
      listBuses(), supabase.from("routes").select("*"), supabase.from("dispatch_alerts").select("*").eq("handled", false),
      supabase.from("complaints").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("problems").select("*").order("created_at", { ascending: false }).limit(30),
      supabase.from("road_reports").select("*").eq("resolved", false), getDriverScorecard().catch(() => [] as DriverScore[]),
      supabase.from("stops").select("*"), supabase.from("bus_stop_times").select("*"),
      supabase.from("trips").select("*").not("sos_at", "is", null).is("ended_at", null),
      supabase.from("profiles").select("id,name"),
    ]);
    setBuses(bs); setRoutes((rs ?? []) as Route[]); setAlerts((al ?? []) as DispatchAlert[]);
    setComplaints((cp ?? []) as Complaint[]); setProblems((pr ?? []) as Problem[]); setRoads((ro ?? []) as RoadReport[]);
    setScores(sc); setStops((st ?? []) as Stop[]); setTimes((bt ?? []) as BusStopTime[]); setSosTrips((tr ?? []) as Trip[]);
    setProfiles(Object.fromEntries(((pf ?? []) as Profile[]).map((p) => [p.id, p.name])));
  }, []);

  useEffect(() => {
    if (!profile) return;
    const first = setTimeout(load, 0);
    const offs = ["buses", "complaints", "problems", "road_reports", "trips", "dispatch_alerts"].map((t2) => onTableChange(t2, load));
    return () => { clearTimeout(first); offs.forEach((f) => f()); };
  }, [profile, load]);

  const busOf = (id: string) => buses.find((b) => b.id === id);
  const routeOf = (id?: string | null) => routes.find((r) => r.id === id);
  const pct = (b: Bus) => Math.round((100 * b.rider_count) / b.capacity);

  async function nextBus(a: DispatchAlert) {
    try { await sendNextBus(a.id); setMsg(t("sent")); load(); } catch (e) { setMsg((e as Error).message); }
  }
  async function complaintStatus(c: Complaint, status: Complaint["status"]) {
    try { await updateComplaint(c.id, status); load(); } catch (e) { setMsg((e as Error).message); }
  }
  async function resolveRoad(r: RoadReport) {
    try { await resolveRoadCut(r.id); load(); } catch (e) { setMsg((e as Error).message); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;

  const sosTripsOn = sosTrips.filter((x) => !x.ended_at);

  return (
    <div className="min-h-dvh bg-background font-body text-on-surface" dir={lang === "ur" ? "rtl" : "ltr"}>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-outline-variant bg-surface/95 px-5 py-3 backdrop-blur">
        <div>
          <p className="font-label text-xs uppercase tracking-wide text-on-surface-variant">{t("mTitle")}</p>
          <h1 className="font-headline text-lg font-semibold">{profile.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button onClick={async () => { await signOut(); router.replace("/login"); }} aria-label={t("signOut")} className="grid size-10 place-items-center rounded-full bg-surface-container-lowest"><LogOut className="size-5" /></button>
        </div>
      </header>

      {/* SOS banner */}
      {sosTripsOn.map((x) => {
        const b = busOf(x.bus_id);
        return (
          <div key={x.id} role="alert" className="flex items-center gap-3 bg-error px-5 py-3 text-on-error">
            <Siren className="size-6 animate-pulse" />
            <div className="flex-1">
              <p className="font-bold">{t("sosAlert")} — {profiles[x.passenger_id] ?? "?"} · {b?.number ?? ""}</p>
              <p className="text-xs">{t("mSosHint")}</p>
            </div>
            <a className="rounded-lg bg-surface-container-lowest px-3 py-1.5 text-sm font-semibold text-error" href={`/trip/${x.share_token}`} target="_blank" rel="noreferrer">{t("mView")}</a>
          </div>
        );
      })}

      {/* Dispatch alerts */}
      {alerts.map((a) => {
        const b = busOf(a.bus_id);
        return (
          <div key={a.id} className="mx-5 mt-3 flex items-center gap-3 rounded-xl border border-warning/40 bg-warning-container p-4">
            <AlertTriangle className="size-6 shrink-0 text-warning" />
            <div className="flex-1">
              <p className="font-semibold">{b?.number ?? ""} — {a.reason}</p>
              <p className="text-xs text-on-surface-variant">{routeOf(b?.route_id)?.name}</p>
            </div>
            <button onClick={() => nextBus(a)} className="flex min-h-10 items-center gap-1 rounded-lg bg-primary px-3 font-label text-xs font-semibold text-on-primary">
              <Megaphone className="size-4" />{t("sendNextBus")}
            </button>
          </div>
        );
      })}
      {msg && <p className="px-5 pt-3 text-sm text-success">{msg}</p>}

      {/* Tabs */}
      <nav className="sticky top-[57px] z-30 mt-3 flex gap-1 overflow-x-auto border-b border-outline-variant bg-surface px-5">
        {TABS.map((x) => (
          <button key={x.id} onClick={() => setTab(x.id)} className={`min-h-11 shrink-0 border-b-2 px-3 font-label text-xs font-semibold ${tab === x.id ? "border-primary text-primary" : "border-transparent text-on-surface-variant"}`}>
            {t(x.key)}
          </button>
        ))}
      </nav>

      <main className="mx-auto max-w-5xl px-5 py-4">
        {tab === "fleet" && (
          <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-outline-variant text-start font-label text-xs uppercase text-on-surface-variant">
                <th className="p-3 text-start">{t("bus")}</th><th className="p-3 text-start">{t("route")}</th><th className="p-3 text-start">{t("mLoad")}</th>
                <th className="p-3 text-start">{t("status")}</th><th className="p-3 text-start">{t("mAtStop")}</th>
              </tr></thead>
              <tbody>
                {buses.map((b) => {
                  const r = routeOf(b.route_id); const p = pct(b);
                  const stop = stops.find((s) => s.route_id === b.route_id && s.seq === b.current_stop_seq);
                  return (
                    <tr key={b.id} className="border-b border-outline-variant last:border-0">
                      <td className="p-3 font-bold">{b.number}</td>
                      <td className="p-3">{r?.code} · {r?.name}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-surface-container-high">
                            <div className={`h-full ${p >= 90 ? "bg-error" : p >= 40 ? "bg-warning" : "bg-success"}`} style={{ width: `${Math.min(p, 100)}%` }} />
                          </div>
                          <span className="font-label text-xs tabular-nums">{b.rider_count}/{b.capacity} · {p}%</span>
                        </div>
                      </td>
                      <td className="p-3"><span className={`rounded px-2 py-0.5 font-label text-xs ${b.status === "full" ? "bg-error-container text-on-error-container" : b.status === "problem" ? "bg-warning-container text-on-warning-container" : "bg-success-container text-on-success-container"}`}>{b.status}</span></td>
                      <td className="p-3 text-on-surface-variant">{stop?.name ?? "—"}</td>
                    </tr>
                  );
                })}
                {!buses.length && <tr><td colSpan={5} className="p-6 text-center text-on-surface-variant">{t("loading")}</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {tab === "map" && (
          <MapTab buses={buses} routes={routes} stops={stops} roads={roads} sosTrips={sosTripsOn} profiles={profiles} busOf={busOf} onResolve={resolveRoad} />
        )}

        {tab === "complaints" && (
          <div className="flex flex-col gap-3">
            {[...complaints].sort((a, b) => Number(b.priority) - Number(a.priority)).map((c) => {
              const b = busOf(c.bus_id);
              return (
                <article key={c.id} className={`rounded-xl border p-4 ${c.priority ? "border-error/50 bg-error-container/40" : "border-outline-variant bg-surface-container-lowest"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold capitalize">{catLabel(c.category)}{c.priority && <span className="ms-2 rounded bg-error px-1.5 py-0.5 text-[10px] font-bold text-on-error">PRIORITY</span>}</p>
                      <p className="text-sm text-on-surface-variant">{b?.number} · {profiles[c.reporter_id] ?? ""} · {new Date(c.created_at).toLocaleString()}</p>
                      {c.text && <p className="mt-1 text-sm">{c.text}</p>}
                      {c.lat != null && <p className="mt-1 flex items-center gap-1 text-xs text-on-surface-variant"><MapPin className="size-3" />{c.lat.toFixed(4)}, {c.lng?.toFixed(4)}</p>}
                    </div>
                    <span className="rounded bg-surface-container-high px-2 py-0.5 font-label text-xs">{c.status}</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    {c.status === "open" && <button onClick={() => complaintStatus(c, "reviewing")} className="min-h-9 rounded-lg bg-surface-container-high px-3 text-xs font-semibold">{t("mReview")}</button>}
                    {c.status !== "resolved" && <button onClick={() => complaintStatus(c, "resolved")} className="min-h-9 rounded-lg bg-success px-3 text-xs font-semibold text-on-success">{t("mResolve")}</button>}
                  </div>
                </article>
              );
            })}
            {!complaints.length && <p className="rounded-xl bg-surface-container-lowest p-6 text-center text-on-surface-variant">{t("mNoComplaints")}</p>}
          </div>
        )}

        {tab === "drivers" && (
          <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-container-lowest">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-outline-variant font-label text-xs uppercase text-on-surface-variant">
                <th className="p-3 text-start">{t("mDriver")}</th><th className="p-3 text-start">{t("mBus")}</th><th className="p-3 text-start">{t("mComplaints")}</th>
                <th className="p-3 text-start">{t("mOpen")}</th><th className="p-3 text-start">{t("mRash")}</th><th className="p-3 text-start">{t("mHarass")}</th>
              </tr></thead>
              <tbody>
                {scores.map((s) => (
                  <tr key={s.driver_id} className={`border-b border-outline-variant last:border-0 ${s.harassment > 0 ? "bg-error-container/40" : ""}`}>
                    <td className="p-3 font-semibold">{s.driver_name}</td>
                    <td className="p-3">{s.bus_number ?? "—"}</td>
                    <td className="p-3 tabular-nums">{s.total}</td><td className="p-3 tabular-nums">{s.open}</td>
                    <td className="p-3 tabular-nums">{s.rash_driving}</td><td className="p-3 tabular-nums">{s.harassment}</td>
                  </tr>
                ))}
                {!scores.length && <tr><td colSpan={6} className="p-6 text-center text-on-surface-variant">{t("loading")}</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {tab === "commissions" && <CommissionPanel />}

        {tab === "problems" && (
          <div className="flex flex-col gap-2">
            {problems.map((p) => {
              const b = busOf(p.bus_id);
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
                  <span className="rounded bg-warning-container px-2 py-0.5 font-label text-xs text-on-warning-container">{p.tag}</span>
                  <div className="flex-1">
                    <p className="text-sm">{p.text}</p>
                    <p className="text-xs text-on-surface-variant">{b?.number} · {new Date(p.created_at).toLocaleString()}{p.source === "voice" ? " · 🎙" : ""}</p>
                  </div>
                </div>
              );
            })}
            {!problems.length && <p className="rounded-xl bg-surface-container-lowest p-6 text-center text-on-surface-variant">{t("mNoProblems")}</p>}
          </div>
        )}

        {tab === "manage" && <ManageTab routes={routes} stops={stops} times={times} />}
      </main>
    </div>
  );
}

function MapTab({ buses, routes, stops, roads, sosTrips, profiles, busOf, onResolve }: {
  buses: Bus[]; routes: Route[]; stops: Stop[]; roads: RoadReport[]; sosTrips: Trip[];
  profiles: Record<string, string>; busOf: (id: string) => Bus | undefined; onResolve: (r: RoadReport) => void;
}) {
  const { t } = useT();
  const markers: MapMarker[] = [];
  for (const b of buses) if (b.lat != null && b.lng != null) {
    const p = Math.round((100 * b.rider_count) / b.capacity);
    markers.push({ id: b.id, lat: b.lat, lng: b.lng, color: p >= 90 ? "#BF0715" : p >= 40 ? "#AC3400" : "#006D30", label: b.number });
  }
  for (const s of stops) markers.push({ id: s.id, lat: s.lat, lng: s.lng, color: "#77767B" });
  for (const r of roads) markers.push({ id: `road-${r.id}`, lat: r.lat, lng: r.lng, color: "#BF0715", label: `${t("roadCut")}: ${r.kind}` });
  for (const tr of sosTrips) {
    const b = busOf(tr.bus_id);
    if (b?.lat != null && b.lng != null) markers.push({ id: `sos-${tr.id}`, lat: b.lat, lng: b.lng, color: "#BF0715", label: `SOS ${profiles[tr.passenger_id] ?? ""}` });
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-xl border border-outline-variant"><MapView markers={markers} height={420} /></div>
      <div className="flex flex-col gap-2">
        {roads.map((r) => (
          <div key={r.id} className="flex items-center gap-3 rounded-xl border border-error/40 bg-error-container/40 p-3">
            <MapPin className="size-5 text-error" />
            <div className="flex-1">
              <p className="font-semibold capitalize">{r.kind} — {routeName(routes, r.route_id)}</p>
              <p className="text-xs text-on-surface-variant">{r.note ?? ""} · {new Date(r.created_at).toLocaleString()}</p>
            </div>
            <button onClick={() => onResolve(r)} className="flex min-h-9 items-center gap-1 rounded-lg bg-success px-3 text-xs font-semibold text-on-success"><CheckCircle2 className="size-4" />{t("mResolve")}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function routeName(routes: Route[], id?: string | null) { return routes.find((r) => r.id === id)?.code ?? ""; }

function ManageTab({ routes, stops, times }: { routes: Route[]; stops: Stop[]; times: BusStopTime[] }) {
  const { t } = useT();
  const [busNum, setBusNum] = useState("");
  const [busRoute, setBusRoute] = useState("");
  const [stopName, setStopName] = useState("");
  const [stopRoute, setStopRoute] = useState("");
  const [msg, setMsg] = useState("");
  const input = "w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm";

  // NOTE: buses/stops have no client INSERT policy yet — needs add_bus/add_stop RPCs (flagged to Taha).
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4" onSubmit={(e) => { e.preventDefault(); setMsg(t("mRpcPending")); }}>
        <h2 className="mb-3 font-headline text-base font-semibold">{t("mAddBus")}</h2>
        <input className={`${input} mb-2`} placeholder={t("mBusNumber")} value={busNum} onChange={(e) => setBusNum(e.target.value)} required />
        <select className={`${input} mb-3`} value={busRoute} onChange={(e) => setBusRoute(e.target.value)} required>
          <option value="">{t("route")}</option>
          {routes.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.name}</option>)}
        </select>
        <button className="w-full rounded-lg bg-primary py-2.5 font-semibold text-on-primary">{t("mAddBus")}</button>
        {msg && <p className="mt-2 text-xs text-warning">{msg}</p>}
      </form>

      <form className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4" onSubmit={(e) => { e.preventDefault(); setMsg(t("mRpcPending")); }}>
        <h2 className="mb-3 font-headline text-base font-semibold">{t("mAddStop")}</h2>
        <input className={`${input} mb-2`} placeholder={t("mStopName")} value={stopName} onChange={(e) => setStopName(e.target.value)} required />
        <select className={`${input} mb-3`} value={stopRoute} onChange={(e) => setStopRoute(e.target.value)} required>
          <option value="">{t("route")}</option>
          {routes.map((r) => <option key={r.id} value={r.id}>{r.code} · {r.name}</option>)}
        </select>
        <button className="w-full rounded-lg bg-primary py-2.5 font-semibold text-on-primary">{t("mAddStop")}</button>
      </form>

      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 md:col-span-2">
        <h2 className="mb-3 font-headline text-base font-semibold">{t("mDelays")}</h2>
        <div className="flex flex-col gap-1 text-sm">
          {times.slice(0, 15).map((x) => {
            const late = x.reached_at && new Date(x.reached_at).getTime() - plannedDate(x.planned_time).getTime() > 5 * 60e3;
            return (
              <div key={`${x.bus_id}-${x.stop_id}`} className="flex justify-between border-b border-outline-variant py-1.5 last:border-0">
                <span>{stops.find((s) => s.id === x.stop_id)?.name ?? x.stop_id.slice(0, 8)}</span>
                <span className={late ? "font-semibold text-error" : "text-on-surface-variant"}>
                  {t("mPlanned")}: {plannedDate(x.planned_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {t("mActual")}: {x.reached_at ? new Date(x.reached_at).toLocaleTimeString() : "—"}{late ? " · " + t("mLate") : ""}
                </span>
              </div>
            );
          })}
          {!times.length && <p className="py-3 text-on-surface-variant">{t("mNoTimes")}</p>}
        </div>
      </section>
    </div>
  );
}
