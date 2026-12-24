"use client";
import { QRCodeSVG } from "qrcode.react";
import { useT } from "@/lib/i18n";
import type { Profile } from "@/lib/supabase/types";

export default function QrTab({ profile }: { profile: Profile }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p className="font-semibold">{t("yourQr")}</p>
      <div className="rounded-3xl border bg-white p-5 shadow">
        <QRCodeSVG value={profile.id} size={240} level="M" />
      </div>
      <p className="text-lg font-bold">{profile.name}</p>
      <div className="w-full rounded-xl bg-slate-100 p-3">
        <p className="text-xs text-slate-500">{t("yourCode")}</p>
        <p className="break-all font-mono text-xs select-all">{profile.id}</p>
      </div>
    </div>
  );
}
