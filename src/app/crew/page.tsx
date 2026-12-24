"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Bus as BusIcon, CheckCircle2, MapPin, QrCode, ScanLine, TriangleAlert } from "lucide-react";
import {
  addCashRider, adjustLadiesCount, agentTopUp, boardTrip, listBuses, markBusFull, myEarnings, onTableChange, quoteFare, removeRider, reportPassenger, reportProblem, reportRoadCut, resolveQr, signOut,
  updateBusStop, updateLocation,
} from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import type { Bus, Earnings, FareQuote, PassengerLookup, RoadKind, Stop } from "@/lib/supabase/types";
import type { PassengerReportCategory, VoiceResult } from "@/lib/api";
import VoiceButton from "./_components/VoiceButton";
import LanguageToggle from "@/components/ui/LanguageToggle";

const QrScanner = dynamic(() => import("@/components/ui/QrScanner"), { ssr: false });
const TAGS = ["breakdown", "accident", "traffic", "road_cut", "harassment", "medical", "overcrowding", "other"];
const ROAD_KINDS: RoadKind[] = ["water", "gas", "power", "telecom", "construction", "accident", "other"];

export default function CrewPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const { profile, ready } = useRequireRole(["conductor", "driver", "manager"]);
  const [buses, setBuses] = useState<Bus[]>([]);
  const [busId, setBusId] = useState<string>("");
  const [stops, setStops] = useState<Stop[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [dest, setDest] = useState("");
  const [pickup, setPickup] = useState("");
  const [who, setWho] = useState<PassengerLookup | null>(null);
  const [topPkr, setTopPkr] = useState(200);
  const [comm, setComm] = useState<Earnings | null>(null);
  const [quoteRes, setQuoteRes] = useState<{ key: string; q: FareQuote | null; err?: string } | null>(null);
  const [stopSel, setStopSel] = useState("");
  const [problem, setProblem] = useState("");
  const [tag, setTag] = useState("other");
  const [repCat, setRepCat] = useState<PassengerReportCategory>("abuse");
  const [repText, setRepText] = useState("");
  const [repDone, setRepDone] = useState<number | null>(null);
  const [roadKind, setRoadKind] = useState<RoadKind>("water");
  const [roadNote, setRoadNote] = useState("");
  const [sharing, setSharing] = useState(true); // the bus location is what families and ETA depend on: on by default
  const lastScan = useRef("");

  const bus = buses.find((b) => b.id === busId);
  const say = (ok: boolean, text: string) => setMsg({ ok, text });
  const [fromVoice, setFromVoice] = useState(false);
  const [voiceRoad, setVoiceRoad] = useState<VoiceResult["roadCut"]>(null);
  function onVoice(r: VoiceResult) {
    setProblem(r.text); if ((TAGS as readonly string[]).includes(r.tag)) setTag(r.tag);
    setFromVoice(true); setVoiceRoad(r.roadCut); say(true, `${t("voiceHeard")}: ${r.text}`);
  }
  const run = async (fn: () => Promise<unknown>, okText?: string) => {
    try { await fn(); if (okText) say(true, okText); } catch (e) { say(false, (e as Error).message); }
  };

  const refresh = useCallback(async () => {
    const list = await listBuses();
    setBuses(list);
    setBusId((cur) => cur || list.find((b) => b.driver_id === profile?.id || b.conductor_id === profile?.id)?.id || list[0]?.id || "");
  }, [profile?.id]);

  useEffect(() => {
    if (!profile) return;
    const first = setTimeout(refresh, 0);
    const off = onTableChange("buses", refresh);
    return () => { clearTimeout(first); off(); };
  }, [profile, refresh]);

  useEffect(() => {
    if (!bus) return;
    supabase.from("stops").select("*").eq("route_id", bus.route_id).order("seq").then(({ data }) => {
      const s = (data ?? []) as Stop[];
      setStops(s);
      setDest(s[s.length - 1]?.id ?? "");
      setPickup(s.find((x) => x.seq === bus.current_stop_seq)?.id ?? s[0]?.id ?? "");
      setStopSel(s.find((x) => x.seq === bus.current_stop_seq)?.id ?? s[0]?.id ?? "");
    });
  }, [bus?.route_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const qkey = `${busId}|${pickup}|${dest}`;
  useEffect(() => {
    if (!pending || !busId || !pickup || !dest || pickup === dest) return;
    let alive = true;
    quoteFare(busId, pickup, dest)
      .then((q) => { if (alive) setQuoteRes({ key: qkey, q }); })
      .catch((e) => { if (alive) setQuoteRes({ key: qkey, q: null, err: (e as Error).message }); });
    return () => { alive = false; };
  }, [pending, busId, pickup, dest, qkey]);
  const quote = quoteRes?.key === qkey ? quoteRes.q : null;

  useEffect(() => {
    if (!sharing || !busId) return;
    const send = () => navigator.geolocation.getCurrentPosition(
      (p) => { updateLocation(busId, p.coords.latitude, p.coords.longitude).catch(() => {}); },
      () => say(false, t("locationDenied")), { enableHighAccuracy: true },
    );
    send();
    const id = setInterval(send, 15000);
    return () => clearInterval(id);
  }, [sharing, busId, t]);

  function onScanned(text: string) {
    if (text === lastScan.current) return;
    lastScan.current = text;
    setTimeout(() => { lastScan.current = ""; }, 3000);
    setScanning(false); setMsg(null); setWho(null); setPending(null); setRepDone(null); setRepText("");
    resolveQr(text).then((p) => { setWho(p); setPending(p.id); }).catch((e) => say(false, (e as Error).message));
  }

  async function doTopUp() {
    if (!pending) return;
    try {
      const r = await agentTopUp(pending, topPkr);
      say(true, `${r.passenger}: +${r.points_added} ${t("pts")} (${t("rs")} ${r.pkr}) · ${t("balance")} ${r.balance} · ${t("commissionToday")} +${t("rs")} ${r.commission_pkr}`);
      setWho((w) => (w ? { ...w, points: r.balance } : w)); refresh(); loadComm();
    } catch (e) { say(false, (e as Error).message); }
  }
  const loadComm = useCallback(() => { myEarnings().then(setComm).catch(() => {}); }, []);
  useEffect(() => { const first = setTimeout(loadComm, 0); return () => clearTimeout(first); }, [loadComm]);

  async function doBoard() {
    if (!pending || !busId || !dest) return;
    try {
      const r = await boardTrip(pending, busId, pickup, dest);
      say(true, r.repeat ? `${r.passenger}: ${t("alreadyBoarded")}` : `${t("boarded")}: ${r.passenger} · ${t("rs")} ${r.fare_pkr} (${r.fare} ${t("pts")}, ${r.km} ${t("km")})${r.bonus ? ` · +${r.bonus} ${t("bonusPoint")}` : ""} · ${t("balance")} ${r.balance}`);
      setPending(null); setTyped(""); setWho(null);
      refresh();
    } catch (e) { say(false, (e as Error).message); }
  }

  if (!ready || !profile) return <main className="p-6">{t("loading")}</main>;

  const pct = bus ? Math.round((100 * bus.rider_count) / bus.capacity) : 0;
  const sel = "w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background p-4 pb-28 font-body text-on-surface" dir={lang === "ur" ? "rtl" : "ltr"}>
      {/* Header: bus selector + GPS toggle */}
      <header className="flex items-center justify-between pb-3 pt-5">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-lg bg-secondary-container text-on-secondary-container"><BusIcon className="size-5" /></div>
          <div>
            <p className="font-label text-[10px] uppercase text-on-surface-variant">{t("assignedBus")}</p>
            <select value={busId} onChange={(e) => setBusId(e.target.value)} className="rounded-md border border-outline-variant bg-surface px-2 py-1 font-headline text-sm font-semibold" aria-label={t("selectBus")}>
              {buses.map((b) => <option key={b.id} value={b.id}>{b.number}{b.service === "pink" ? " ♀" : ""}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button onClick={async () => { await signOut(); router.replace("/login"); }} className="grid size-10 place-items-center rounded-full bg-surface-container-lowest"><span className="text-xs">⎋</span></button>
        </div>
      </header>

      {/* Earnings strip */}
      {comm && (
        <section className="mb-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3">
          <p className="font-headline text-lg font-bold">{t("earnedToday")}: {t("rs")} {comm.today_pkr}</p>
          <p className="text-xs text-on-surface-variant">{t("fromBoardings")}: {t("rs")} {comm.today_boarding_pkr} ({comm.boardings_today}) · {t("fromTopups")}: {t("rs")} {comm.today_topup_pkr} ({comm.topups_today}) · {t("bonus")}: {t("rs")} {comm.today_bonus_pkr}</p>
          <p className="mt-1 font-label text-[10px] uppercase text-on-surface-variant">{t("commissionPending")}: {t("rs")} {comm.pending_pkr} · {t("floatLabel")}: {Number(profile.points).toFixed(1)} {t("pts")}</p>
        </section>
      )}

      {msg && <p role="status" className={`mb-3 rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {!bus ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
          <BusIcon className="mx-auto mb-2 size-8 text-on-surface-variant" />
          <p className="font-headline font-semibold">{t("noBusAssigned")}</p>
          <p className="mt-1 text-sm text-on-surface-variant">{t("noBusAssignedHint")}</p>
        </div>
      ) : (
        <main className="flex flex-1 flex-col gap-4">
          {/* 1. Scan & board */}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-headline text-base font-semibold">{t("scanAndBoard")}</h2>
              <span className="font-label text-[10px] text-success">{t("cameraReady")}</span>
            </div>
            <button onClick={() => { setScanning(!scanning); setPending(null); }}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary font-headline font-semibold text-on-primary">
              <ScanLine className="size-6" />{scanning ? t("stopScan") : t("scanPassenger")}
            </button>
            {scanning && <div className="mt-3"><QrScanner onResult={onScanned} /></div>}
            <div className="mt-3 flex gap-2">
              <input className={`${sel} flex-1`} placeholder={t("typeCode")} value={typed} onChange={(e) => setTyped(e.target.value.trim())} />
              <button onClick={() => typed && onScanned(typed)} className="rounded-lg bg-surface-container-high px-4 font-semibold">{t("lookup")}</button>
            </div>

            {who && (
              <div className="mt-3 rounded-lg border border-secondary/40 bg-secondary-container/40 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{who.name}{who.gender ? <span className="ms-2 rounded bg-surface px-1.5 py-0.5 font-label text-[10px]">{who.gender}</span> : null}</p>
                    <p className="font-label text-xs text-on-surface-variant">ID: {who.id.slice(0, 8).toUpperCase()} · {t("verified")}</p>
                  </div>
                  <div className="text-end">
                    <p className="font-display text-lg font-bold">{Number(who.points).toFixed(1)} PTS</p>
                    <p className="font-label text-xs text-secondary">{t("rs")} {Math.round(who.points * 80)}</p>
                  </div>
                </div>
              </div>
            )}

            {bus?.service === "pink" && <p className="rounded-xl bg-pink-600 p-3 text-center font-headline font-bold text-white">♀ {t("pinkBusBanner")}</p>}
            {who && pending && bus?.service === "pink" && who.gender !== "female" && <p className="rounded-xl bg-error-container p-3 text-sm font-semibold text-on-error-container">{t("pinkNotAllowed")}</p>}
            {who && pending && (
              <div className="mt-3 rounded-lg border border-error/30 bg-error-container/40 p-3">
                <p className="mb-2 font-label text-[10px] font-bold uppercase text-on-error-container">{t("reportPassenger")}</p>
                {repDone != null ? (
                  <p className={`text-sm font-medium ${repDone >= 3 ? "text-error" : "text-on-error-container"}`}>
                    {t("passengerReported")}{repDone >= 3 ? ` — ${repDone} ${t("reportsIn30d")}` : ""}
                  </p>
                ) : (
                  <>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {(["abuse", "harassment", "violence", "fare_evasion", "other"] as PassengerReportCategory[]).map((c) => (
                        <button key={c} onClick={() => setRepCat(c)} className={`min-h-8 rounded-full border px-2 text-[10px] capitalize ${repCat === c ? "border-error bg-error text-on-error" : "border-outline-variant bg-surface"}`}>{c.replace("_", " ")}</button>
                      ))}
                    </div>
                    <input className="mb-2 w-full rounded-lg border border-outline-variant bg-surface p-2 text-sm" placeholder={t("optionalNote")} value={repText} onChange={(e) => setRepText(e.target.value)} />
                    <button className="w-full rounded-lg bg-error py-2 text-sm font-semibold text-on-error" onClick={() => run(async () => {
                      const n = await reportPassenger({ passengerId: who.id, busId, category: repCat, text: repText.trim() || undefined });
                      setRepDone(n.reports_30d);
                    }, t("sent"))}>{t("sendReport")}</button>
                  </>
                )}
              </div>
            )}

            {pending && (
              <div className="mt-3 flex flex-col gap-2 rounded-lg bg-surface-container-low p-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-medium text-on-surface-variant">{t("pickup")}<select className={`${sel} mt-1`} value={pickup} onChange={(e) => setPickup(e.target.value)}>
                    {stops.map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
                  </select></label>
                  <label className="text-xs font-medium text-on-surface-variant">{t("destination")}<select className={`${sel} mt-1`} value={dest} onChange={(e) => setDest(e.target.value)}>
                    {stops.filter((s) => s.id !== pickup).map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
                  </select></label>
                </div>
                {quote ? (
                  <p className="rounded-lg bg-surface p-2 text-center font-headline font-bold">{t("distanceFare")} · {quote.km} {t("km")} — {t("rs")} {quote.pkr} · {quote.points} PTS</p>
                ) : quoteRes?.key === qkey && quoteRes.err ? <p className="text-sm text-error">{quoteRes.err}</p> : null}
                <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-success font-headline font-semibold text-on-success" disabled={!quote || (bus?.service === "pink" && who?.gender !== "female")} onClick={doBoard}>
                  <QrCode className="size-5" />{t("board")} · -{quote?.points ?? ""} PTS
                </button>
              </div>
            )}
          </section>

          {/* 2. Add points */}
          {pending && (
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-headline text-base font-semibold">{t("addPointsCash")}</h2>
                <span className="rounded bg-secondary-container px-2 py-0.5 font-label text-[10px] font-semibold text-on-secondary-container">{t("commissionPct")}</span>
              </div>
              <div className="mb-2 grid grid-cols-4 gap-2">
                {[100, 200, 500, 1000].map((a) => (
                  <button key={a} onClick={() => setTopPkr(a)} className={`min-h-11 rounded-lg border font-semibold ${topPkr === a ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>{t("rs")} {a}</button>
                ))}
              </div>
              <button className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-on-primary" onClick={doTopUp}>
                <CheckCircle2 className="size-4" />{t("addPoints")}: {t("rs")} {topPkr} = {(topPkr / 80).toFixed(1)} PTS
              </button>
              <p className="mt-1 text-center font-label text-[10px] text-on-surface-variant">{t("commissionEarned")}: {t("rs")} {(topPkr * 0.02).toFixed(2)}</p>
            </section>
          )}

          {/* 3. Rider counter + ladies seats */}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-label text-xs uppercase text-on-surface-variant">{t("busLoad")}</p>
              <span className="font-label text-xs font-bold">{bus.rider_count} / {bus.capacity} ({pct}%)</span>
            </div>
            <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-surface-container-high">
              <div className={`h-full rounded-full ${pct >= 90 ? "bg-error" : pct >= 40 ? "bg-warning" : "bg-success"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {([[t("cashRiders"), bus.rider_count, () => run(() => removeRider(bus.id)), () => run(() => addCashRider(bus.id))],
                [t("ladiesSeatsFree"), bus.ladies_capacity - bus.ladies_count, () => run(() => adjustLadiesCount(bus.id, -1)), () => run(() => adjustLadiesCount(bus.id, 1))]] as const).map(([label, val, dec, inc]) => (
                <div key={label} className="flex items-center justify-between rounded-lg bg-surface-container-low p-2.5">
                  <div><p className="font-label text-[10px] uppercase text-on-surface-variant">{label}</p><p className="font-headline text-lg font-bold">{val}</p></div>
                  <div className="flex gap-1">
                    <button onClick={dec} className="grid size-9 place-items-center rounded-md bg-surface-container-high font-bold">−</button>
                    <button onClick={inc} className="grid size-9 place-items-center rounded-md bg-surface-container-high font-bold">+</button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Driver controls */}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <h2 className="mb-2 font-headline text-base font-semibold">{t("driverControls")}</h2>
            <label className="mb-2 block text-xs font-medium text-on-surface-variant">{t("currentStop")}
              <select className={`${sel} mt-1`} value={stopSel} onChange={(e) => setStopSel(e.target.value)}>
                {stops.map((s) => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
              </select>
            </label>
            <div className="mb-2 grid grid-cols-2 gap-2">
              <button className="min-h-11 rounded-lg bg-surface-container-high font-semibold" onClick={() => run(() => updateBusStop(bus.id, stopSel, "reached"), t("sent"))}>{t("markReached")}</button>
              <button className="min-h-11 rounded-lg bg-surface-container-high font-semibold" onClick={() => run(() => updateBusStop(bus.id, stopSel, "departed"), t("sent"))}>{t("markDeparted")}</button>
            </div>
            <button className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-error font-semibold text-on-error" onClick={() => run(() => markBusFull(bus.id), t("sent"))}>
              <TriangleAlert className="size-4" />{t("busFullPanic")}
            </button>
          </section>

          {/* 5. Report problem */}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <h2 className="mb-2 font-headline text-base font-semibold">{t("reportProblem")}</h2>
            <div className="mb-2 flex flex-wrap gap-2">
              {TAGS.map((x) => (
                <button key={x} onClick={() => setTag(x)} className={`min-h-9 rounded-full border px-2.5 text-xs capitalize ${tag === x ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>{x.replace("_", " ")}</button>
              ))}
            </div>
            <div className="mb-2 flex gap-2">
              <textarea className={`${sel} flex-1`} rows={2} placeholder={t("problemText")} value={problem} onChange={(e) => { setProblem(e.target.value); setFromVoice(false); }} />
              <VoiceButton onResult={onVoice} onError={(m) => say(false, m)} />
            </div>
            <button className="w-full rounded-lg bg-warning py-2.5 font-semibold text-on-warning" disabled={!problem.trim()}
              onClick={() => run(async () => {
                await reportProblem(bus.id, problem.trim(), tag, fromVoice ? "voice" : "text");
                if (voiceRoad && bus.lat != null && bus.lng != null) await reportRoadCut({ kind: voiceRoad.kind, lat: bus.lat, lng: bus.lng, note: voiceRoad.place || problem.trim(), routeId: bus.route_id });
                setProblem(""); setFromVoice(false); setVoiceRoad(null);
              }, t("sent"))}>{t("sendProblem")}</button>
          </section>

          {/* 6. Road cut */}
          <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-headline text-base font-semibold">{t("reportRoadCut")}</h2>
              <span className="flex items-center gap-1 font-label text-[10px] text-success"><MapPin className="size-3" />{t("gpsAuto")}</span>
            </div>
            <div className="mb-2 flex flex-wrap gap-2">
              {ROAD_KINDS.map((k) => (
                <button key={k} onClick={() => setRoadKind(k)} className={`min-h-9 rounded-full border px-2.5 text-xs capitalize ${roadKind === k ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface"}`}>{k}</button>
              ))}
            </div>
            <input className={`${sel} mb-2`} placeholder={t("optionalNote")} value={roadNote} onChange={(e) => setRoadNote(e.target.value)} />
            <button className="w-full rounded-lg bg-secondary py-2.5 font-semibold text-on-secondary" onClick={() => run(async () => {
              const p = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 }));
              await reportRoadCut({ kind: roadKind, lat: p.coords.latitude, lng: p.coords.longitude, note: roadNote.trim() || undefined, routeId: bus.route_id });
              setRoadNote("");
            }, t("sent"))}>{t("pinRoadCut")}</button>
          </section>

          {/* Location toggle */}
          <label className="flex min-h-11 items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-4">
            <input type="checkbox" className="size-5" checked={sharing} onChange={(e) => setSharing(e.target.checked)} />
            <span className="text-sm">{sharing ? t("locationOn") : t("shareLocation")}</span>
            {sharing && <span className="ms-auto font-label text-[10px] font-bold text-success">GPS ON</span>}
          </label>
        </main>
      )}
    </div>
  );
}
