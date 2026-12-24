"use client";
// Tiny i18n: dictionary + hook. English / Urdu (RTL). Add your keys under your own section below.
import { useSyncExternalStore } from "react";

export type Lang = "en" | "ur";

const dict = {
  en: {
    appName: "Safar Saathi", signIn: "Sign in", signOut: "Sign out", email: "Email", password: "Password", loading: "Loading...",
    // passenger (Hunain)
    wallet: "Wallet", myQr: "My QR", trip: "Trip", history: "History", topUp: "Top up", points: "Points", gotOff: "I got off",
    sendToContact: "Send to trusted contact", sos: "SOS", crowdEmpty: "Empty", crowdFilling: "Filling", crowdFull: "Full",
    // crew + manager (Abdullah)
    scanQr: "Scan QR", busFull: "Bus full", reached: "Reached", departed: "Departed", reportProblem: "Report problem",
    sendNextBus: "Send next bus", cashRider: "Cash rider",
    // safety + complaints (shared)
    complaint: "Complain", harassment: "Harassment", rashDriving: "Rash driving", rudeBehaviour: "Rude behaviour",
    ladiesSection: "Ladies section", rateStop: "Rate stop safety", roadCut: "Report road cut",
  },
  ur: {
    appName: "سفر ساتھی", signIn: "لاگ ان", signOut: "لاگ آؤٹ", email: "ای میل", password: "پاس ورڈ", loading: "لوڈ ہو رہا ہے...",
    wallet: "والیٹ", myQr: "میرا کیو آر", trip: "سفر", history: "تاریخ", topUp: "پوائنٹس خریدیں", points: "پوائنٹس", gotOff: "میں اتر گیا",
    sendToContact: "قابلِ اعتماد شخص کو بھیجیں", sos: "ایمرجنسی", crowdEmpty: "خالی", crowdFilling: "بھر رہی ہے", crowdFull: "بھری ہوئی",
    scanQr: "کیو آر اسکین کریں", busFull: "بس بھر گئی", reached: "پہنچ گئے", departed: "روانہ", reportProblem: "مسئلہ بتائیں",
    sendNextBus: "اگلی بس بھیجیں", cashRider: "نقد مسافر",
    complaint: "شکایت", harassment: "ہراسانی", rashDriving: "لاپرواہ ڈرائیونگ", rudeBehaviour: "بدتمیزی",
    ladiesSection: "خواتین کا حصہ", rateStop: "اسٹاپ کی حفاظت کی ریٹنگ", roadCut: "سڑک کھدائی کی اطلاع",
  },
} as const;

export type Key = keyof (typeof dict)["en"];

const listeners = new Set<() => void>();
let current: Lang = "en";
if (typeof window !== "undefined") {
  const saved = localStorage.getItem("lang");
  if (saved === "ur" || saved === "en") current = saved;
}

function apply() {
  if (typeof document !== "undefined") {
    document.documentElement.lang = current;
    document.documentElement.dir = current === "ur" ? "rtl" : "ltr";
  }
}
apply();

export function setLang(l: Lang) {
  current = l;
  if (typeof window !== "undefined") localStorage.setItem("lang", l);
  apply();
  listeners.forEach((f) => f());
}

const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

/** const { t, lang } = useT();  t("wallet") */
export function useT() {
  const lang = useSyncExternalStore(subscribe, () => current, () => "en" as Lang);
  return { lang, t: (k: Key) => dict[lang][k] ?? dict.en[k] };
}
