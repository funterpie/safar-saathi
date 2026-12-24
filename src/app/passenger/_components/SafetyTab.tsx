"use client";
import { useCallback, useEffect, useState } from "react";
import { Moon, Share2, ShieldCheck, Star } from "lucide-react";
import { fileComplaint, getStopSafety, listBuses, onTableChange, rateStopSafety, reportRoadCut } from "@/lib/api";
import { supabase } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import type { Bus, ComplaintCategory, RoadKind, Stop, Trip } from "@/lib/supabase/types";
import type { Profile } from "@/lib/supabase/types";

const CATS: { id: ComplaintCategory; label: string; prio?: boolean }[] = [
  { id: "harassment", label: "Harassment", prio: true }, { id: "rash_driving", label: "Rash Driving" },
  { id: "overcharging", label: "Overcharging" }, { id: "rude_behaviour", label: "Rude Behaviour" },
  { id: "late_or_skipped_stop", label: "Skipped Stop" }, { id: "dirty_or_unsafe_bus", label: "Dirty Bus" },
];
const KINDS: RoadKind[] = ["water", "gas", "power", "telecom", "construction", "accident", "other"];

export default function SafetyTab({ profile }: { profile: Profile }) {
  const { t } = useT();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [bus, setBus] = useState<Bus | null>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [safety, setSafety] = useState<Record<string, { avg: number; votes: number }>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cat, setCat] = useState<ComplaintCategory>("harassment");
  const [ctext, setCtext] = useState("");
  const [kind, setKind] = useState<RoadKind>("water");
  const [note, setNote] = useState("");
  const [rating, setRating] = useState(0);

  const load = useCallback(async () => {
    const [{ data: tr }, bs, ss, { data: st }] = await Promise.all([
      supabase.from("trips").select("*").eq("passenger_id", profile.id).is("ended_at", null).order("boarded_at", { ascending: false }).limit(1),
      listBuses(), getStopSafety().catch(() => []), supabase.from("stops").select("*"),
    ]);
    const cur = ((tr ?? [])[0] as Trip | undefined) ?? null;
    setTrip(cur);
    setBus(bs.find((b) => b.id === cur?.bus_id) ?? null);
    setStops((st ?? []) as Stop[]);
    setSafety(Object.fromEntries(ss.map((x) => [x.stop_id, { avg: Number(x.avg_rating), votes: x.votes }])));
  }, [profile.id]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const offs = [onTableChange("trips", load), onTableChange("buses", load)];
    return () => { clearTimeout(first); offs.forEach((f) => f()); };
  }, [load]);

  const destStop = stops.find((s) => s.id === trip?.destination_stop_id) ?? null;
  const destSafety = destStop ? safety[destStop.id] : undefined;

  async function complain() {
    if (!trip) return setMsg({ ok: false, text: t("noActiveTrip") });
    try {
      let lat: number | undefined, lng: number | undefined;
      try { const p = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000 })); lat = p.coords.latitude; lng = p.coords.longitude; } catch { /* optional */ }
      await fileComplaint({ busId: trip.bus_id, tripId: trip.id, category: cat, text: ctext.trim() || undefined, lat, lng });
      setMsg({ ok: true, text: cat === "harassment" ? t("complaintPriority") : t("complaintSent") });
      setCtext("");
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }

  async function roadCut() {
    try {
      const p = await new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 }));
      await reportRoadCut({ kind, lat: p.coords.latitude, lng: p.coords.longitude, note: note.trim() || undefined, routeId: bus?.route_id });
      setMsg({ ok: true, text: t("roadCutSent") }); setNote("");
    } catch { setMsg({ ok: false, text: t("locationDenied") }); }
  }

  async function rate() {
    if (!destStop || !rating) return;
    try { await rateStopSafety(destStop.id, rating); setMsg({ ok: true, text: t("saved") }); load(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }

  function whatsapp() {
    const text = `${t("shareMsg")}: ${bus?.number ?? ""} — ${window.location.origin}/trip/${trip?.share_token ?? ""}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  return (
    <div className="flex flex-col gap-4">
      {msg && <p role="status" className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-success-container text-on-success-container" : "bg-error-container text-on-error-container"}`}>{msg.text}</p>}

      {/* Ladies seats + trusted contact */}
      {bus && (
        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-label text-xs uppercase text-on-surface-variant">{t("ladiesSection")}</p>
              <p className="font-headline text-lg font-semibold">{bus.ladies_capacity - bus.ladies_count} {t("seatsOpen")}</p>
              <p className="text-xs text-on-surface-variant">{bus.number}</p>
            </div>
            <button onClick={whatsapp} className="flex items-center gap-2 rounded-lg bg-secondary-container px-3 py-2 font-label text-xs font-semibold text-on-secondary-container">
              <Share2 className="size-4" />{t("shareLocation")}
            </button>
          </div>
        </section>
      )}

      {/* Stop safety rating */}
      {destStop && (
        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <p className="font-label text-xs uppercase text-on-surface-variant">{t("rateStop")}</p>
              <p className="font-headline text-base font-semibold">{destStop.name}</p>
            </div>
            {destSafety && <span className="font-label text-sm font-semibold">{destSafety.avg.toFixed(1)} / 5</span>}
          </div>
          {destSafety && destSafety.avg < 3 && (
            <p className="mb-2 flex items-center gap-2 rounded-lg bg-warning-container p-2 text-xs text-on-warning-container"><Moon className="size-4" />{t("unsafeAtNight")}</p>
          )}
          <div className="mb-2 flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setRating(n)} aria-label={`${n}/5`} className="min-h-11 flex-1">
                <Star className={`mx-auto size-6 ${n <= rating ? "fill-warning text-warning" : "text-outline"}`} />
              </button>
            ))}
          </div>
          <p className="mb-2 text-xs text-on-surface-variant">1 = {t("unsafe")} · 5 = {t("safeLit")}</p>
          <button onClick={rate} disabled={!rating} className="w-full rounded-lg bg-primary py-2.5 font-semibold text-on-primary disabled:opacity-40">{t("submitRating")}</button>
        </section>
      )}

      {/* Complaint */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <h2 className="mb-3 font-headline text-base font-semibold">{t("fileComplaint")}</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)}
              className={`min-h-10 rounded-full border px-3 text-xs font-medium ${cat === c.id ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-low text-on-surface"}`}>
              {c.prio && <span className="me-1">!</span>}{t(("cat_" + c.id) as never) || c.label}
            </button>
          ))}
        </div>
        <textarea rows={2} value={ctext} onChange={(e) => setCtext(e.target.value)} placeholder={t("complaintDetails")}
          className="mb-3 w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm" />
        <button onClick={complain} disabled={!trip} className="w-full rounded-lg bg-primary py-3 font-semibold text-on-primary disabled:opacity-40">
          <ShieldCheck className="me-1 inline size-4" />{t("submitComplaint")}
        </button>
      </section>

      {/* Road cut report */}
      <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <p className="mb-1 font-label text-xs uppercase text-on-surface-variant">{t("routeHazard")}</p>
        <h2 className="mb-3 font-headline text-base font-semibold">{t("reportRoadCut")}</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button key={k} onClick={() => setKind(k)}
              className={`min-h-10 rounded-full border px-3 text-xs font-medium capitalize ${kind === k ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-low"}`}>
              {k}
            </button>
          ))}
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("optionalNote")}
          className="mb-3 w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm" />
        <button onClick={roadCut} className="w-full rounded-lg bg-secondary py-3 font-semibold text-on-secondary">{t("submitRoadCut")}</button>
      </section>
    </div>
  );
}
