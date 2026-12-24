"use client";
import { setLang, useT } from "@/lib/i18n";

export default function LanguageToggle() {
  const { lang } = useT();
  return (
    <button
      onClick={() => setLang(lang === "en" ? "ur" : "en")}
      className="rounded-full border border-slate-300 px-3 py-1 text-sm font-medium"
      aria-label="Switch language"
    >
      {lang === "en" ? "اردو" : "English"}
    </button>
  );
}
