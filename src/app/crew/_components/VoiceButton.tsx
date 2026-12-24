"use client";
// Tap to record, tap to stop (auto-stops at 25 s). The recording goes to /api/problem-voice (Gemini) which returns clean text + a tag.
import { useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { analyzeVoiceReport, type VoiceResult } from "@/lib/api";
import { blobToWav16k } from "@/lib/audio";

export default function VoiceButton({ onResult, onError }: { onResult: (r: VoiceResult) => void; onError: (m: string) => void }) {
  const rec = useRef<MediaRecorder | null>(null); const chunks = useRef<Blob[]>([]); const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<"idle" | "rec" | "busy">("idle");

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream); chunks.current = [];
      mr.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop()); if (timer.current) clearTimeout(timer.current);
        setState("busy");
        try { onResult(await analyzeVoiceReport(await blobToWav16k(new Blob(chunks.current, { type: mr.mimeType })))); }
        catch (e) { onError((e as Error).message); } finally { setState("idle"); }
      };
      mr.start(); rec.current = mr; setState("rec");
      timer.current = setTimeout(() => { if (mr.state === "recording") mr.stop(); }, 25000);
    } catch { onError("Microphone permission denied"); }
  }
  function stop() { if (rec.current?.state === "recording") rec.current.stop(); }

  return (
    <button type="button" onClick={state === "rec" ? stop : state === "idle" ? start : undefined} disabled={state === "busy"} aria-label="voice report"
      className={`grid w-11 place-items-center rounded-lg ${state === "rec" ? "animate-pulse bg-error text-on-error" : "bg-surface-container-high"}`}>
      {state === "busy" ? <Loader2 className="size-5 animate-spin" /> : state === "rec" ? <Square className="size-5" /> : <Mic className="size-5" />}
    </button>
  );
}
