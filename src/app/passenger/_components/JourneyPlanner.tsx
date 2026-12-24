"use client";
// "Where to?": pick where you are (or use GPS) and where you want to go. We find the best bus(es), where to change, how long and how much.
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bus, Clock, Footprints, LocateFixed, Repeat, Search } from "lucide-react";
import { useT } from "@/lib/i18n";
import { findPlaces, type Endpoint, type Itinerary, type Network, type Place } from "@/lib/planner";
import { plainNetwork, planTrip } from "@/lib/plannerData";

function PlaceInput({ label, value, onChange, onPick, net, extra }: { label: string; value: string; onChange: (v: string) => void; onPick: (p: Place) => void; net: Network | null; extra?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => (net && value.length > 1 && open ? findPlaces(net, value, 6) : []), [net, value, open]);
  return (
    <div className="relative">
      <label className="font-label text-xs uppercase text-on-surface-variant">{label}</label>
      <div className="mt-1 flex gap-2">
        <input value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} className="min-h-12 min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface px-3" placeholder="Baloch Colony" />
        {extra}
      </div>
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-outline-variant bg-surface-container-lowest shadow-lg">
          {hits.map((p) => (
            <li key={p.key}><button className="flex min-h-11 w-full items-center justify-between px-3 text-start hover:bg-surface-container" onClick={() => { onPick(p); onChange(p.name); setOpen(false); }}>
              <span className="font-semibold">{p.name}</span><span className="font-label text-xs text-on-surface-variant">{p.routeCodes.slice(0, 4).join(" · ")}</span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function JourneyPlanner() {
  const { t } = useT();
  const [net, setNet] = useState<Network | null>(null);
  const [fromText, setFromText] = useState(""); const [toText, setToText] = useState("");
  const [from, setFrom] = useState<Endpoint | null>(null); const [to, setTo] = useState<Endpoint | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [res, setRes] = useState<{ options: Itinerary[]; live: string[]; at: number } | null>(null);

  useEffect(() => { let alive = true; plainNetwork().then((n) => { if (alive) setNet(n); }).catch((e) => { if (alive) setErr((e as Error).message); }); return () => { alive = false; }; }, []);

  function locate() {
    navigator.geolocation.getCurrentPosition(
      (p) => { setFrom({ lat: p.coords.latitude, lng: p.coords.longitude }); setFromText(t("useMyLocation")); },
      () => setErr("Location permission denied: type your starting place instead."), { enableHighAccuracy: true, timeout: 8000 });
  }
  async function go() {
    if (!from || !to) return;
    setBusy(true); setErr(""); setRes(null);
    try { const r = await planTrip(from, to); setRes({ options: r.options, live: r.liveRoutes, at: Date.now() }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  const labelText = (l: string) => (l === "fastest" ? t("planFastest") : l === "fewest transfers" ? t("planFewest") : t("planCheapest"));
  const clock = (min: number) => new Date((res?.at ?? 0) + min * 60000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
      <p className="mb-3 font-headline text-lg font-semibold">{t("planTitle")}</p>
      <div className="flex flex-col gap-3">
        <PlaceInput label={t("planFrom")} value={fromText} onChange={(v) => { setFromText(v); if (from && "lat" in from) setFrom(null); }} onPick={(p) => setFrom({ placeKey: p.key })} net={net}
          extra={<button onClick={locate} aria-label={t("useMyLocation")} className="grid min-h-12 w-12 place-items-center rounded-lg border border-outline-variant"><LocateFixed className="size-5" /></button>} />
        <PlaceInput label={t("planTo")} value={toText} onChange={setToText} onPick={(p) => setTo({ placeKey: p.key })} net={net} />
        <button onClick={go} disabled={!from || !to || busy} className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-on-primary disabled:opacity-40"><Search className="size-5" />{busy ? t("planSearching") : t("findRoute")}</button>
      </div>
      {err && <p className="mt-3 rounded-lg bg-error-container p-3 text-sm text-on-error-container">{err}</p>}
      {res && !res.options.length && <p className="mt-3 rounded-lg bg-warning-container p-3 text-sm text-on-warning-container">{t("planNoRoute")}</p>}

      <div className="mt-4 flex flex-col gap-4">
        {res?.options.map((it) => (
          <article key={it.signature} className="rounded-xl border border-outline-variant bg-surface p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {it.labels.map((l) => <span key={l} className="rounded bg-secondary-container px-2 py-0.5 font-label text-xs font-semibold text-on-secondary-container">{labelText(l)}</span>)}
              <span className="ms-auto font-display text-xl font-bold tabular-nums">{it.totalMinutes} {t("minShort")}</span>
            </div>
            <p className="mb-2 flex flex-wrap gap-x-3 text-sm text-on-surface-variant">
              <span>{t("rs")} {it.farePkr} ({it.points} {t("pts")})</span><span>{it.transfers} {it.transfers === 1 ? t("planChange") : t("planChanges")}</span><span className="flex items-center gap-1"><Clock className="size-3.5" />{t("planArrive")} {clock(it.totalMinutes)}</span>
            </p>
            <ol className="flex flex-col gap-2">
              {it.legs.map((l, i) => (
                <li key={i} className="flex gap-3">
                  {l.kind === "ride" ? <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md text-xs font-bold text-white" style={{ background: l.color }}><Bus className="size-4" /></span>
                    : l.kind === "walk" ? <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-surface-container"><Footprints className="size-4" /></span>
                    : <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-surface-container"><Clock className="size-4" /></span>}
                  <div className="text-sm">
                    {l.kind === "ride" && (<>
                      <p className="font-semibold">{t("planTake")} {l.routeCode}: {l.fromStop.name} <ArrowRight className="inline size-3.5" /> {l.toStop.name}</p>
                      <p className="text-on-surface-variant">{l.stopsCount} {t("planStopsWord")} · {l.minutes} {t("minShort")} · {l.km} {t("km")} · {t("rs")} {l.farePkr}</p>
                    </>)}
                    {l.kind === "wait" && <p className="text-on-surface-variant">{l.live ? t("planWaitLive") : t("planWait")} {l.minutes} {t("minShort")} ({l.routeCode}, {l.atName})</p>}
                    {l.kind === "walk" && (l.why === "transfer" && l.meters < 120
                      ? <p className="flex items-center gap-1 font-semibold"><Repeat className="size-4" />{t("planChangeAt")} {l.toName}</p>
                      : <p className="text-on-surface-variant">{t("planWalk")} {l.meters} m {l.why === "start" ? `${t("planWalkToStop")} ${l.toName}` : `${l.fromName} → ${l.toName}`} ({l.minutes} {t("minShort")})</p>)}
                  </div>
                </li>
              ))}
            </ol>
          </article>
        ))}
        {res && res.options.length > 0 && <p className="font-label text-xs text-on-surface-variant">{t("planTickets")} {res.live.length ? `${t("planLiveNote")}: ${res.live.length}. ` : ""}{t("planTyp")}</p>}
      </div>
    </section>
  );
}
