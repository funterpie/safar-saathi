"use client";
import { Scanner } from "@yudiel/react-qr-scanner";

/** Camera QR scanner. Calls onResult(text) once per scan. Needs HTTPS or localhost. */
export default function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border">
      <Scanner
        onScan={(codes) => { const v = codes?.[0]?.rawValue; if (v) onResult(v); }}
        onError={() => { /* camera denied: user can paste the code instead */ }}
        constraints={{ facingMode: "environment" }}
      />
    </div>
  );
}
