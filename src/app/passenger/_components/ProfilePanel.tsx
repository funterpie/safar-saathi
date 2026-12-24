"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { setGender, setLanguage, signOut } from "@/lib/api";
import { setLang, useT } from "@/lib/i18n";
import type { Profile } from "@/lib/supabase/types";

export default function ProfilePanel({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const { t, lang } = useT();
  const router = useRouter();
  const [gender, setG] = useState(profile.gender ?? "");
  const [msg, setMsg] = useState("");

  async function pickGender(g: string) {
    setG(g); setMsg("");
    try { await setGender(g as "female" | "male" | "other"); } catch (e) { setMsg((e as Error).message); }
  }
  async function pickLang(l: "en" | "ur") {
    setLang(l);
    try { await setLanguage(l); } catch { /* local still applies */ }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div className="w-full max-w-[430px] rounded-t-2xl bg-surface p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-headline text-lg font-semibold">{t("profile")}</h2>
          <button onClick={onClose} aria-label="Close"><X className="size-5" /></button>
        </div>
        <div className="mb-4 rounded-xl bg-surface-container-lowest p-4">
          <p className="font-semibold">{profile.name}</p>
          <p className="text-sm text-on-surface-variant">{profile.role}</p>
          <p className="mt-1 font-label text-xs text-on-surface-variant">{t("points")}: {profile.points}</p>
        </div>

        <p className="mb-1 font-label text-xs uppercase text-on-surface-variant">{t("language")}</p>
        <div className="mb-4 grid grid-cols-2 gap-2">
          {(["en", "ur"] as const).map((l) => (
            <button key={l} onClick={() => pickLang(l)}
              className={`min-h-11 rounded-lg border font-semibold ${lang === l ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-low"}`}>
              {l === "en" ? "English" : "اردو"}
            </button>
          ))}
        </div>

        <p className="mb-1 font-label text-xs uppercase text-on-surface-variant">{t("gender")}</p>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {(["female", "male", "other"] as const).map((g) => (
            <button key={g} onClick={() => pickGender(g)}
              className={`min-h-11 rounded-lg border font-semibold capitalize ${gender === g ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-low"}`}>
              {t(`gender_${g}` as never) || g}
            </button>
          ))}
        </div>

        {msg && <p className="mb-2 text-sm text-error">{msg}</p>}
        <button onClick={async () => { await signOut(); router.replace("/login"); }}
          className="w-full rounded-lg bg-error py-3 font-semibold text-on-error">{t("signOut")}</button>
      </div>
    </div>
  );
}
