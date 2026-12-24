"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Share2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { Profile } from "@/lib/supabase/types";

export default function QrTab({ profile }: { profile: Profile }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try { await navigator.clipboard.writeText(profile.id); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  const share = () => {
    const text = `${t("yourQr")}: ${profile.id}`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <section className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-5 text-center">
        <p className="font-label text-xs uppercase tracking-wide text-on-surface-variant">{t("yourQr")}</p>
        <div className="mx-auto my-4 w-fit rounded-lg bg-white p-4 shadow-sm">
          <QRCodeSVG value={profile.id} size={220} level="M" />
        </div>
        <p className="font-headline text-lg font-semibold">{profile.name}</p>
        <p className="font-label text-xs text-on-surface-variant">{t("points")}: {profile.points} · {t("scanToBoard")}</p>
      </section>

      <button onClick={copy} className="flex w-full items-center justify-between rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <div className="text-start">
          <p className="font-label text-xs uppercase text-on-surface-variant">{t("yourCode")}</p>
          <p className="break-all font-mono text-xs text-on-surface-variant">{profile.id}</p>
        </div>
        {copied ? <Check className="size-5 text-success" /> : <Copy className="size-5 text-on-surface-variant" />}
      </button>

      <button onClick={share} className="flex w-full items-center justify-center gap-2 rounded-xl bg-secondary p-4 font-semibold text-on-secondary">
        <Share2 className="size-5" />{t("shareQr")}
      </button>
    </div>
  );
}
