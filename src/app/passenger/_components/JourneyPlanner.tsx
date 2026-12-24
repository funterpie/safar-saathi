"use client";
// "Where to?": pick where you are (or use GPS) and where you want to go. We find the best bus(es), where to change, how long and how much.
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeftRight, ArrowRight, Bus, CheckCircle2, Clock, Footprints, LocateFixed, MapPin, Repeat, Search, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { findPlaces, type Endpoint, type Itinerary, type Leg, type Network, type Place } from "@/lib/planner";
import { plainNetwork, planTrip } from "@/lib/plannerData";
import type { MapLine, MapMarker } from "@/components/ui/MapView";

const MapView = dynamic(() => import("@/components/ui/MapView"), { ssr: false });

interface GeoRoute { code: string; color: string; geometry: [number, number][] }
const geoCache = new Map<string, Promise<GeoRoute | null>>();
function loadGeo(code: string) {
  if (!geoCache.has(code)) geoCache.set(code, fetch(`/routes/${code}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return geoCache.get(code)!;
}

function PlaceInput({ label, value, onChange, onPick, net, extra }: { label: string; value: string; onChange: (v: string) => void; onPick: (p: Place) => void; net: Network | null; extra?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => (net && value.length > 1 && open ? findPlaces(net, value, 6) : []), [net, value, open]);
  return (
    <div className="relative">
      <label className="font-label text-[10px] uppercase tracking-wide text-on-surface-variant">{label}</label>
      <div className="mt-1 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            className="min-h-12 w-full rounded-xl border border-outline-variant bg-surface px-3 pe-9 text-sm" placeholder="Baloch Colony" />
          {value && <button onClick={() => { onChange(""); setOpen(false); }} className="absolute end-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-on-surface-variant" aria-label="clear"><X className="size-4" /></button>}
        </div>
        {extra}
      </div>
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg">
          {hits.map((p) => (
            <li key={p.key}><button className="flex min-h-11 w-full items-center justify-between px-3 text-start hover:bg-surface-container" onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(p); onChange(p.name); setOpen(false); }}>
              <span className="font-semibold">{p.name}</span>
              <span className="flex gap-1">{p.routeCodes.slice(0, 3).map((c) => <span key={c} className="rounded bg-surface-container px-1.5 py-0.5 font-label text-[10px] font-bold">{c}</span>)}</span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LegIcon({ leg }: { leg: Leg }) {
  if (leg.kind === "ride") return <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg text-white shadow-sm" style={{ background: leg.color }}><Bus className="size-4" /></span>;
  if (leg.kind === "walk") return <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-container-high text-on-surface-variant"><Footprints className="size-4" /></span>;
  return <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-tertiary-container text-on-tertiary-container"><Clock className="size-4" /></span>;
}

export default function JourneyPlanner() {
  const { t } = useT();
  const [net, setNet] = useState<Network | null>(null);
  const [fromText, setFromText] = useState(""); const [toText, setToText] = useState("");
  const [from, setFrom] = useState<Endpoint | null>(null); const [to, setTo] = useState<Endpoint | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [res, setRes] = useState<{ options: Itinerary[]; live: string[]; at: number } | null>(null);
  const [sel, setSel] = useState(0);
  const [geo, setGeo] = useState<Record<string, GeoRoute>>({});

  useEffect(() => { let alive = true; plainNetwork().then((n) => { if (alive) setNet(n); }).catch((e) => { if (alive) setErr((e as Error).message); }); return () => { alive = false; }; }, []);

  const chosen = res?.options[sel] ?? null;
  // load route geometry for the chosen option's ride legs
  useEffect(() => {
    if (!chosen) return;
    const codes = [...new Set(chosen.legs.filter((l) => l.kind === "ride").map((l) => l.routeCode))];
    let alive = true;
    Promise.all(codes.filter((c) => !geo[c]).map((c) => loadGeo(c).then((g) => [c, g] as const))).then((pairs) => {
      if (!alive) return;
      const add = Object.fromEntries(pairs.filter(([, g]) => g).map(([c, g]) => [c, g!]));
      if (Object.keys(add).length) setGeo((prev) => ({ ...prev, ...add }));
    });
    return () => { alive = false; };
  }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  const { lines, markers } = useMemo(() => {
    const L: MapLine[] = []; const M: MapMarker[] = [];
    if (!chosen) return { lines: L, markers: M };
    for (const leg of chosen.legs) {
      if (leg.kind === "ride") {
        const g = geo[leg.routeCode];
        if (g?.geometry?.length) {
          // trim the drawn line to the boarded->alighted stops if we can match them
          L.push({ id: `${leg.routeCode}-${leg.fromStop.id}-${leg.toStop.id}`, coords: g.geometry.map(([lng, lat]) => [lat, lng] as [number, number]), color: leg.color, weight: 5, opacity: 0.9 });
        }
        M.push({ id: `b-${leg.fromStop.id}`, lat: leg.fromStop.lat, lng: leg.fromStop.lng, color: "#ffffff", label: leg.routeCode, small: true });
        M.push({ id: `a-${leg.toStop.id}`, lat: leg.toStop.lat, lng: leg.toStop.lng, color: leg.color, label: leg.routeCode });
      }
    }
    // endpoints
    if (from && "lat" in from) M.push({ id: "from", lat: from.lat, lng: from.lng, color: "#00504A", label: t("planFrom") });
    if (to && "lat" in to) M.push({ id: "to", lat: to.lat, lng: to.lng, color: "#AC3400", label: t("planTo") });
    return { lines: L, markers: M };
  }, [chosen, geo, from, to, t]);

  function locate() {
    navigator.geolocation.getCurrentPosition(
      (p) => { setFrom({ lat: p.coords.latitude, lng: p.coords.longitude }); setFromText(t("useMyLocation")); },
      () => setErr("Location permission denied: type your starting place instead."), { enableHighAccuracy: true, timeout: 8000 });
  }
  function swap() { setFromText(toText); setToText(fromText); const f = from, tt = to; setFrom(tt); setTo(f); }
  async function go() {
    if (!from || !to) return;
    setBusy(true); setErr(""); setRes(null); setSel(0);
    try { const r = await planTrip(from, to); setRes({ options: r.options, live: r.liveRoutes, at: Date.now() }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const labelText = (l: string) => (l === "fastest" ? t("planFastest") : l === "fewest transfers" ? t("planFewest") : t("planCheapest"));
  const clock = (min: number) => new Date((res?.at ?? 0) + min * 60000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <MapPin className="size-5 text-secondary" />
        <p className="font-headline text-lg font-semibold">{t("planTitle")}</p>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-end gap-2">
          <div className="flex-1"><PlaceInput label={t("planFrom")} value={fromText} onChange={(v) => { setFromText(v); if (from && "lat" in from) setFrom(null); }} onPick={(p) => setFrom({ placeKey: p.key })} net={net}
            extra={<button onClick={locate} aria-label={t("useMyLocation")} className="grid min-h-12 w-12 place-items-center rounded-xl border border-outline-variant bg-surface text-secondary"><LocateFixed className="size-5" /></button>} /></div>
          <button onClick={swap} aria-label="swap" className="mb-0.5 grid size-10 shrink-0 place-items-center rounded-full border border-outline-variant bg-surface-container-low text-on-surface-variant"><ArrowLeftRight className="size-4" /></button>
        </div>
        <PlaceInput label={t("planTo")} value={toText} onChange={setToText} onPick={(p) => setTo({ placeKey: p.key })} net={net} />
        <button onClick={go} disabled={!from || !to || busy} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary font-headline font-semibold text-on-primary shadow-sm disabled:opacity-40">
          {busy ? <span className="size-5 animate-spin rounded-full border-2 border-on-primary/30 border-t-on-primary" /> : <Search className="size-5" />}{busy ? t("planSearching") : t("findRoute")}
        </button>
      </div>
      {err && <p className="mt-3 rounded-xl bg-error-container p-3 text-sm text-on-error-container">{err}</p>}
      {res && !res.options.length && <p className="mt-3 rounded-xl bg-warning-container p-3 text-sm text-on-warning-container">{t("planNoRoute")}</p>}

      {/* map of chosen option */}
      {chosen && (lines.length > 0 || markers.length > 0) && (
        <div className="mt-4 overflow-hidden rounded-xl border border-outline-variant">
          <MapView markers={markers} lines={lines} height={220} fitKey={`${sel}-${chosen.signature}`} />
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {busy && [0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-container-high" />)}
        {res?.options.map((it, idx) => {
          const active = idx === sel;
          return (
            <button key={it.signature} onClick={() => setSel(idx)} className={`w-full rounded-2xl border p-3 text-start transition ${active ? "border-secondary bg-secondary-container/30 ring-1 ring-secondary/40" : "border-outline-variant bg-surface hover:border-outline"}`}>
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {it.labels.map((l) => <span key={l} className="rounded-md bg-secondary-container px-2 py-0.5 font-label text-[10px] font-bold uppercase text-on-secondary-container">{labelText(l)}</span>)}
                {it.transfers === 0 && <span className="flex items-center gap-1 rounded-md bg-success-container px-2 py-0.5 font-label text-[10px] font-bold text-on-success-container"><CheckCircle2 className="size-3" />{t("planDirect")}</span>}
                <span className="ms-auto font-display text-xl font-bold tabular-nums">{it.totalMinutes} {t("minShort")}</span>
              </div>
              <p className="mb-2 flex flex-wrap gap-x-3 text-xs text-on-surface-variant">
                <span className="font-semibold text-on-surface">{t("rs")} {it.farePkr} ({it.points} {t("pts")})</span>
                <span>{it.transfers} {it.transfers === 1 ? t("planChange") : t("planChanges")}</span>
                <span className="flex items-center gap-1"><Clock className="size-3.5" />{t("planArrive")} {clock(it.totalMinutes)}</span>
              </p>
              <ol className="relative flex flex-col gap-2.5 border-s-2 border-outline-variant/60 ps-3">
                {it.legs.map((l, i) => (
                  <li key={i} className="relative flex gap-3">
                    <span className="absolute -start-[15px] top-0.5"><LegIcon leg={l} /></span>
                    <div className="text-sm">
                      {l.kind === "ride" && (<>
                        <p className="font-semibold">{t("planTake")} <span className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ background: l.color }}>{l.routeCode}</span>: {l.fromStop.name} <ArrowRight className="inline size-3.5" /> {l.toStop.name}</p>
                        <p className="text-xs text-on-surface-variant">{l.stopsCount} {t("planStopsWord")} · {l.minutes} {t("minShort")} · {l.km} {t("km")} · {t("rs")} {l.farePkr}</p>
                        {l.pink && <p className="mt-0.5 inline-block rounded bg-pink-100 px-1.5 py-0.5 text-[11px] font-semibold text-pink-800">♀ {t("pinkOnRoute")}</p>}
                      </>)}
                      {l.kind === "wait" && <p className={`text-xs ${l.live ? "font-semibold text-secondary" : "text-on-surface-variant"}`}>{l.live ? t("planWaitLive") : t("planWait")} {l.minutes} {t("minShort")} ({l.routeCode}, {l.atName})</p>}
                      {l.kind === "walk" && (l.why === "transfer" && l.meters < 120
                        ? <p className="flex items-center gap-1 text-xs font-semibold"><Repeat className="size-3.5" />{t("planChangeAt")} {l.toName}</p>
                        : <p className="text-xs text-on-surface-variant">{t("planWalk")} {l.meters} m {l.why === "start" ? `${t("planWalkToStop")} ${l.toName}` : `${l.fromName} → ${l.toName}`} ({l.minutes} {t("minShort")})</p>)}
                    </div>
                  </li>
                ))}
              </ol>
            </button>
          );
        })}
        {res && res.options.length > 0 && <p className="font-label text-[10px] text-on-surface-variant">{t("planTickets")} {res.live.length ? `${t("planLiveNote")}: ${res.live.length}. ` : ""}{t("planTyp")}</p>}
      </div>
    </section>
  );
}
