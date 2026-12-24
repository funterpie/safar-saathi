"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onTableChange, signOut } from "@/lib/api";
import { useRequireRole } from "@/lib/useProfile";
import { useT } from "@/lib/i18n";
import LanguageToggle from "@/components/ui/LanguageToggle";
import WalletTab from "./_components/WalletTab";
import QrTab from "./_components/QrTab";
import TripTab from "./_components/TripTab";
import HistoryTab from "./_components/HistoryTab";

type Tab = "wallet" | "qr" | "trip" | "history";

export default function PassengerPage() {
  const router = useRouter();
  const { t } = useT();
  const { profile, ready, refresh } = useRequireRole(["passenger"]);
  const [tab, setTab] = useState<Tab>("wallet");
  const [key, setKey] = useState(0); // bump to refetch history

  // live: balance and history update the moment the conductor scans or an agent adds points
  useEffect(() => {
    if (!ready) return;
    const offs = [onTableChange("profiles", () => refresh()), onTableChange("point_entries", () => setKey((k) => k + 1))];
    return () => offs.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready || !profile) return <main className="mx-auto max-w-md p-4"><div className="h-40 animate-pulse rounded-2xl bg-slate-200" /></main>;

  const changed = () => { refresh(); setKey((k) => k + 1); };
  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: "wallet", icon: "💰", label: t("wallet") }, { id: "qr", icon: "🔳", label: t("myQr") },
    { id: "trip", icon: "🚌", label: t("trip") }, { id: "history", icon: "🕘", label: t("history") },
  ];

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 p-4 pb-28">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{profile.name}</h1>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button className="text-sm underline" onClick={async () => { await signOut(); router.replace("/login"); }}>{t("signOut")}</button>
        </div>
      </header>

      {tab === "wallet" && <WalletTab profile={profile} />}
      {tab === "qr" && <QrTab profile={profile} />}
      {tab === "trip" && <TripTab onChanged={changed} />}
      {tab === "history" && <HistoryTab refreshKey={key} />}

      <nav className="fixed inset-x-0 bottom-0 border-t bg-white">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map((x) => (
            <button key={x.id} onClick={() => setTab(x.id)} aria-current={tab === x.id} className={`flex min-h-16 flex-col items-center justify-center text-xs ${tab === x.id ? "font-bold text-blue-600" : "text-slate-500"}`}>
              <span className="text-xl">{x.icon}</span>{x.label}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}
