// POST /api/problem-voice
// Headers: Authorization: Bearer <supabase access token>   (conductor / driver / manager only)
// Body (JSON): { audioBase64: string, mimeType: string }   e.g. "audio/webm" from MediaRecorder
// Returns: { tag, text, roadCut: { kind, place } | null }
// Then the client calls reportProblem(busId, text, tag, "voice") from src/lib/api.ts (and reportRoadCut if roadCut).
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_BASE64_CHARS = 3_000_000; // about 2 MB of audio
const TAGS = ["breakdown", "accident", "traffic", "road_cut", "harassment", "medical", "overcrowding", "other"];
const ROAD_KINDS = ["water", "gas", "power", "telecom", "construction", "accident", "other"];

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "voice reports are not configured" }, { status: 503 });

  // 1. Only signed-in crew may use this (protects the API key from abuse)
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: role, error: roleErr } = await sb.rpc("my_role");
  if (roleErr || !["conductor", "driver", "manager"].includes(role as string)) {
    return NextResponse.json({ error: "not allowed" }, { status: 403 });
  }

  // 2. Validate input
  let body: { audioBase64?: string; mimeType?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const { audioBase64, mimeType } = body;
  if (!audioBase64 || !mimeType?.startsWith("audio/")) return NextResponse.json({ error: "audioBase64 and audio mimeType required" }, { status: 400 });
  if (audioBase64.length > MAX_BASE64_CHARS) return NextResponse.json({ error: "recording too long" }, { status: 413 });

  // 3. Ask Gemini to transcribe + classify
  const prompt =
    "A bus driver in Karachi recorded a short voice message, probably in Urdu (may mix English). " +
    "1) Write what they said as a clear, short English sentence (max 200 characters) in field text. " +
    `2) Pick the best tag from: ${TAGS.join(", ")}. ` +
    `3) If they describe a road being dug up, blocked or damaged, fill roadCut with kind (one of ${ROAD_KINDS.join(", ")}) and place (landmark or road name in the audio); otherwise roadCut is null. ` +
    "If the audio is silent or unintelligible, use text 'Unclear voice report' and tag 'other'.";

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: audioBase64 } }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            text: { type: "STRING" },
            tag: { type: "STRING", enum: TAGS },
            roadCut: {
              type: "OBJECT", nullable: true,
              properties: { kind: { type: "STRING", enum: ROAD_KINDS }, place: { type: "STRING" } },
            },
          },
          required: ["text", "tag"],
        },
        temperature: 0.1,
      },
    }),
  });
  if (!res.ok) return NextResponse.json({ error: "voice service failed", status: res.status }, { status: 502 });

  try {
    const data = await res.json();
    const parsed = JSON.parse(data.candidates[0].content.parts[0].text);
    const tag = TAGS.includes(parsed.tag) ? parsed.tag : "other";
    const roadCut = parsed.roadCut && ROAD_KINDS.includes(parsed.roadCut.kind)
      ? { kind: parsed.roadCut.kind as string, place: String(parsed.roadCut.place ?? "").slice(0, 100) } : null;
    return NextResponse.json({ text: String(parsed.text).slice(0, 300), tag, roadCut });
  } catch {
    return NextResponse.json({ error: "could not read voice result" }, { status: 502 });
  }
}
