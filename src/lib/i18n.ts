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
    // crew screen (added by Taha)
    selectBus: "Bus", riders: "Riders", ladiesSeats: "Ladies seats", scanPassenger: "Scan passenger", stopScan: "Close scanner",
    destination: "Destination", board: "Board", typeCode: "Or paste passenger code", boarded: "Boarded", alreadyBoarded: "Already on this bus, nothing charged",
    bonusPoint: "bonus point", fareCharged: "Fare", markReached: "Reached", markDeparted: "Departed", currentStop: "Stop", shareLocation: "Share bus location",
    locationOn: "Location sharing is on", problemText: "Describe the problem", send: "Send", sent: "Sent", noBus: "No bus found",
    // passenger + family (added by Taha)
    tripTracker: "Trip tracker", sosAlert: "SOS: rider needs help", tripEnded: "Trip ended. This link no longer shows location.", tripNotFound: "This trip link is not valid.",
    waitingLocation: "Waiting for location. The rider's page must stay open.", lastUpdated: "Last updated", secondsAgo: "s ago", minutesAgo: "min ago", bus: "Bus", route: "Route",
    riderLocation: "Rider", busLocation: "Bus", comingSoon: "coming soon", lowBalance: "Low balance, top up to board", noActiveTrip: "No active trip. Show your QR to the conductor.",
    holdSos: "Hold 2 seconds for SOS", sosSent: "SOS sent. Your family and the manager can see your location.", shareLive: "Share my live location", sharingOn: "Sharing live location",
    familyLink: "Family link", complainTitle: "What went wrong?", busesNow: "Buses now", emptiest: "Emptiest: wait for this one", seatsFree: "ladies seats free", bonusIfBoard: "+1 bonus if you board",
    // money model, agent, fares (added by Taha)
    pickup: "Pickup", fareAuto: "Fare", km: "km", rs: "Rs", pts: "pts", balance: "Balance", agentTitle: "Agent counter", floatLabel: "Your float",
    scanToTopUp: "Scan passenger QR to add points", amountPkr: "Amount received (Rs)", addPoints: "Add points", pointsAdded: "points added",
    howToAddPoints: "Add points with an authorised agent or counter: show your QR and pay cash. JazzCash and Easypaisa are coming soon.",
    fareTable: "Up to 15 km: Rs 80 (1 pt). Over 15 km: Rs 120 (1.5 pts).", rsPerPoint: "1 point = Rs 80", worth: "Worth", passenger: "Passenger",
    trafficTitle: "Traffic on route", free: "Flowing", slow: "Slow", jam: "Jam", estimate: "estimate", live: "live",
    noHistory: "Nothing yet", fare: "Fare", bonus: "Bonus", topup: "Top-up", rateDestination: "How safe is your stop?", saved: "Saved", yourQr: "Show this to the conductor", yourCode: "Your code (backup)",
  },
  ur: {
    appName: "سفر ساتھی", signIn: "لاگ ان", signOut: "لاگ آؤٹ", email: "ای میل", password: "پاس ورڈ", loading: "لوڈ ہو رہا ہے...",
    wallet: "والیٹ", myQr: "میرا کیو آر", trip: "سفر", history: "تاریخ", topUp: "پوائنٹس خریدیں", points: "پوائنٹس", gotOff: "میں اتر گیا",
    sendToContact: "قابلِ اعتماد شخص کو بھیجیں", sos: "ایمرجنسی", crowdEmpty: "خالی", crowdFilling: "بھر رہی ہے", crowdFull: "بھری ہوئی",
    scanQr: "کیو آر اسکین کریں", busFull: "بس بھر گئی", reached: "پہنچ گئے", departed: "روانہ", reportProblem: "مسئلہ بتائیں",
    sendNextBus: "اگلی بس بھیجیں", cashRider: "نقد مسافر",
    complaint: "شکایت", harassment: "ہراسانی", rashDriving: "لاپرواہ ڈرائیونگ", rudeBehaviour: "بدتمیزی",
    ladiesSection: "خواتین کا حصہ", rateStop: "اسٹاپ کی حفاظت کی ریٹنگ", roadCut: "سڑک کھدائی کی اطلاع",
    selectBus: "بس", riders: "مسافر", ladiesSeats: "خواتین کی نشستیں", scanPassenger: "مسافر اسکین کریں", stopScan: "اسکینر بند کریں",
    destination: "منزل", board: "سوار کریں", typeCode: "یا مسافر کا کوڈ لکھیں", boarded: "سوار ہو گئے", alreadyBoarded: "پہلے سے سوار ہیں، کچھ نہیں کٹا",
    bonusPoint: "بونس پوائنٹ", fareCharged: "کرایہ", markReached: "پہنچ گئے", markDeparted: "روانہ", currentStop: "اسٹاپ", shareLocation: "بس کی لوکیشن شیئر کریں",
    locationOn: "لوکیشن شیئرنگ آن ہے", problemText: "مسئلہ بیان کریں", send: "بھیجیں", sent: "بھیج دیا", noBus: "کوئی بس نہیں ملی",
    tripTracker: "سفر کی نگرانی", sosAlert: "ایمرجنسی: مسافر کو مدد چاہیے", tripEnded: "سفر ختم ہو گیا۔ یہ لنک اب لوکیشن نہیں دکھاتا۔", tripNotFound: "یہ سفر کا لنک درست نہیں۔",
    waitingLocation: "لوکیشن کا انتظار ہے۔ مسافر کا صفحہ کھلا رہنا چاہیے۔", lastUpdated: "آخری اپ ڈیٹ", secondsAgo: "سیکنڈ پہلے", minutesAgo: "منٹ پہلے", bus: "بس", route: "روٹ",
    riderLocation: "مسافر", busLocation: "بس", comingSoon: "جلد آ رہا ہے", lowBalance: "پوائنٹس کم ہیں، سوار ہونے کے لیے خریدیں", noActiveTrip: "کوئی سفر نہیں۔ کنڈکٹر کو اپنا کیو آر دکھائیں۔",
    holdSos: "ایمرجنسی کے لیے 2 سیکنڈ دبائیں", sosSent: "ایمرجنسی بھیج دی گئی۔ آپ کے گھر والے اور مینیجر آپ کی لوکیشن دیکھ سکتے ہیں۔", shareLive: "میری لائیو لوکیشن شیئر کریں", sharingOn: "لائیو لوکیشن شیئر ہو رہی ہے",
    familyLink: "گھر والوں کا لنک", complainTitle: "کیا مسئلہ ہوا؟", busesNow: "ابھی بسیں", emptiest: "سب سے خالی: اسی کا انتظار کریں", seatsFree: "خواتین کی نشستیں خالی", bonusIfBoard: "سوار ہونے پر +1 بونس",
    pickup: "سوار ہونے کی جگہ", fareAuto: "کرایہ", km: "کلومیٹر", rs: "روپے", pts: "پوائنٹس", balance: "بیلنس", agentTitle: "ایجنٹ کاؤنٹر", floatLabel: "آپ کا فلوٹ",
    scanToTopUp: "پوائنٹس ڈالنے کے لیے مسافر کا کیو آر اسکین کریں", amountPkr: "وصول شدہ رقم (روپے)", addPoints: "پوائنٹس ڈالیں", pointsAdded: "پوائنٹس شامل ہو گئے",
    howToAddPoints: "پوائنٹس مجاز ایجنٹ یا کاؤنٹر سے ڈلوائیں: اپنا کیو آر دکھائیں اور نقد ادائیگی کریں۔ جاز کیش اور ایزی پیسہ جلد آ رہے ہیں۔",
    fareTable: "15 کلومیٹر تک: 80 روپے (1 پوائنٹ)۔ 15 کلومیٹر سے زیادہ: 120 روپے (1.5 پوائنٹ)۔", rsPerPoint: "1 پوائنٹ = 80 روپے", worth: "مالیت", passenger: "مسافر",
    trafficTitle: "روٹ پر ٹریفک", free: "رواں", slow: "سست", jam: "جام", estimate: "اندازہ", live: "لائیو",
    noHistory: "ابھی کچھ نہیں", fare: "کرایہ", bonus: "بونس", topup: "ٹاپ اپ", rateDestination: "آپ کا اسٹاپ کتنا محفوظ ہے؟", saved: "محفوظ ہو گیا", yourQr: "یہ کنڈکٹر کو دکھائیں", yourCode: "آپ کا کوڈ (بیک اپ)",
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
