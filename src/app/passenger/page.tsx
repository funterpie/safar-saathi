"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bus, Home, LogOut, QrCode, Shield, User, Wallet } from "lucide-react";
import { onTableChange, signOut } from "@/lib/api";
import { useRequireRole } from "@/lib/useProfile";
import { setLang, useT, type Key } from "@/lib/i18n";
import HomeTab from "./_components/HomeTab";
import QrTab from "./_components/QrTab";
import TripTab from "./_components/TripTab";
import WalletTab from "./_components/WalletTab";
import SafetyTab from "./_components/SafetyTab";
import ProfilePanel from "./_components/ProfilePanel";

type Tab = "home" | "qr" | "trip" | "wallet" | "safety";

const NAV: { id: Tab; icon: "home" | "qr_code_2" | "directions_bus" | "account_balance_wallet" | "shield"; key: Key }[] = [
  { id: "home", icon: "home", key: "navHome" },
  { id: "qr", icon: "qr_code_2", key: "navQr" },
  { id: "trip", icon: "directions_bus", key: "navTrip" },
  { id: "wallet", icon: "account_balance_wallet", key: "navWallet" },
  { id: "safety", icon: "shield", key: "navSafety" },
];

export default function PassengerPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const { profile, ready, refresh } = useRequireRole(["passenger"]);
  const [tab, setTab] = useState<Tab>("home");
  const [profileOpen, setProfileOpen] = useState(false);
  const [key, setKey] = useState(0);

  // live: balance and history update the moment the conductor scans or an agent adds points
  useEffect(() => {
    if (!ready) return;
    const offs = [onTableChange("profiles", () => refresh()), onTableChange("point_entries", () => setKey((k) => k + 1))];
    return () => offs.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready || !profile) return <main className="mx-auto max-w-md p-4"><div className="h-40 animate-pulse rounded-2xl bg-surface-container" /></main>;

  const changed = () => { refresh(); setKey((k) => k + 1); };
  const hour = new Date().getHours();
  const greet = hour < 12 ? t("goodMorning") : hour < 17 ? t("goodAfternoon") : t("goodEvening");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background font-body text-on-surface">
      <header className="flex items-center justify-between px-4 pb-2 pt-5">
        <div>
          <p className="font-label text-[11px] uppercase tracking-wide text-on-surface-variant">{greet}</p>
          <h1 className="font-headline text-xl font-semibold">{profile.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLang(lang === "en" ? "ur" : "en")}
            className="flex min-h-10 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-3 font-label text-xs">
            {lang === "en" ? "اردو" : "EN"}
          </button>
          <button onClick={() => setProfileOpen(true)} aria-label={t("profile")} className="grid size-10 place-items-center rounded-full bg-surface-container-lowest text-on-surface-variant">
            <User className="size-5" />
          </button>
          <button onClick={async () => { await signOut(); router.replace("/login"); }} aria-label={t("signOut")} className="grid size-10 place-items-center rounded-full bg-surface-container-lowest text-on-surface-variant">
            <LogOut className="size-5" />
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-4 px-4 pb-28">
        {tab === "home" && <HomeTab profile={profile} onGoTab={setTab} />}
        {tab === "qr" && <QrTab profile={profile} />}
        {tab === "trip" && <TripTab key={key} onChanged={changed} />}
        {tab === "wallet" && <WalletTab key={key} profile={profile} />}
        {tab === "safety" && <SafetyTab profile={profile} />}
      </main>

      {profileOpen && <ProfilePanel profile={profile} onClose={() => setProfileOpen(false)} />}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-surface/95 backdrop-blur">
        <div className="mx-auto grid max-w-[430px] grid-cols-5">
          {NAV.map((x) => {
            const active = tab === x.id;
            const I = { home: Home, qr_code_2: QrCode, directions_bus: Bus, account_balance_wallet: Wallet, shield: Shield }[x.icon];
            return (
              <button key={x.id} onClick={() => setTab(x.id)} aria-current={active}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[11px] ${active ? "font-semibold text-primary" : "text-on-surface-variant"}`}>
                <I className={`size-6 ${active ? "fill-current" : ""}`} fill={active ? "currentColor" : "none"} />
                <span className={lang === "ur" ? "font-urdu" : ""}>{t(x.key)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
