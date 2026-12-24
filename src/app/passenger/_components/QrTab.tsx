"use client";
import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { issueQrToken } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Profile } from "@/lib/supabase/types";

const ROTATE_S = 30;

/** Rotating QR: a new 8-character token every 30 s (valid 60 s). Staff scanning it get a 2-minute window to board/top up this passenger. */
export default function QrTab({ profile }: { profile: Profile }) {
  const { t } = useT();
  const [tok, setTok] = useState<{ token: string; at: number } | null>(null);
  const [now, setNow] = useState(0);
  const [err, setErr] = useState("");

  const fetchTok = useCallback(async () => {
    try { const r = await issueQrToken(); setTok({ token: r.token, at: Date.now() }); setErr(""); }
    catch (e) { setErr((e as Error).message); }
  }, []);

  useEffect(() => {
    const first = setTimeout(fetchTok, 0);
    const rotate = setInterval(fetchTok, ROTATE_S * 1000);
    const tick = setInterval(() => setNow(Date.now()), 500);
    const onVisible = () => { if (!document.hidden) fetchTok(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(first); clearInterval(rotate); clearInterval(tick); document.removeEventListener("visibilitychange", onVisible); };
  }, [fetchTok]);

  const left = tok && now ? Math.max(0, Math.ceil(ROTATE_S - (now - tok.at) / 1000)) : ROTATE_S;
  const code = tok ? `${tok.token.slice(0, 4)}-${tok.token.slice(4)}` : "";

  return (
    <div className="flex flex-col items-center gap-4">
      <section className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-5 text-center">
        <p className="font-label text-xs uppercase tracking-wide text-on-surface-variant">{t("yourQr")}</p>
        <div className="mx-auto my-4 grid h-[252px] w-[252px] place-items-center rounded-lg bg-white p-4 shadow-sm">
          {tok ? <QRCodeSVG value={`SS:${tok.token}`} size={220} level="M" /> : err ? <p className="text-sm text-error">{t("qrFailed")}</p> : <div className="size-40 animate-pulse rounded bg-surface-container" />}
        </div>
        {tok && <p className="font-mono text-2xl font-bold tracking-widest">{code}</p>}
        <div className="mx-auto mt-3 h-1.5 w-48 overflow-hidden rounded-full bg-surface-container-high">
          <div className="h-full rounded-full bg-secondary transition-all duration-500" style={{ width: `${(left / ROTATE_S) * 100}%` }} />
        </div>
        <p className="mt-1 font-label text-xs text-on-surface-variant">{t("qrRefreshIn")} {left}s</p>
        <p className="mt-3 font-headline text-lg font-semibold">{profile.name}</p>
        <p className="font-label text-xs text-on-surface-variant">{t("points")}: {Number(profile.points).toFixed(2)} · {t("rs")} {Math.round(Number(profile.points) * 80)} · {t("scanToBoard")}</p>
      </section>
      {err && <p className="w-full rounded-xl bg-error-container p-3 text-sm text-on-error-container">{err}</p>}
      <p className="flex items-start gap-2 text-start font-label text-xs text-on-surface-variant"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />{t("qrNote")}</p>
      <button onClick={fetchTok} className="flex w-full items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 font-semibold">
        <RefreshCw className="size-5" />{t("qrRefresh")}
      </button>
    </div>
  );
}
