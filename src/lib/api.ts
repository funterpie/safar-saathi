// Typed wrappers over the server functions (RPCs). ALL points/trip changes go through here.
// Every function throws an Error with a readable message on failure.
import { supabase } from "./supabase/client";
import type {
  AgentTopUpResult, BoardResult, CommissionRow, CommissionSummary, Earnings, EtaRow, QrToken, RevenueRow, Bus, ComplaintCategory, DriverScore, FareConfig, FareQuote, PassengerLookup, Profile, PublicTrip,
  RoadKind, StopSafety, Complaint, TrafficPoint,
} from "./supabase/types";

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

// ---- auth / profile ----
export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}
export async function signUp(email: string, password: string, name: string) {
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
  if (error) throw new Error(error.message);
}
export const signOut = () => supabase.auth.signOut();
export async function getMyProfile(): Promise<Profile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (error) throw new Error(error.message);
  return data as Profile;
}
export const setLanguage = (lang: "en" | "ur") => rpc<void>("set_language", { p_lang: lang });
export const setGender = (gender: "female" | "male" | "other") => rpc<void>("set_gender", { p_gender: gender });

// ---- money: points are NOT self-service. Agents (cash) and managers add them; JazzCash/Easypaisa will credit via a server webhook. ----
export async function getFareConfig(): Promise<FareConfig> {
  const { data, error } = await supabase.from("fare_config").select("*").single();
  if (error) throw new Error(error.message);
  return data as FareConfig;
}
export const quoteFare = (busId: string, pickupStopId: string, dropStopId: string) =>
  rpc<FareQuote>("quote_fare", { p_bus: busId, p_pickup: pickupStopId, p_drop: dropStopId });
export const passengerLookup = (passengerId: string) => rpc<PassengerLookup>("passenger_lookup", { p_id: passengerId });
/** Passenger: a fresh short-lived QR token (valid 60 s). The app calls this every 30 s; the QR text is "SS:" + token. */
export const issueQrToken = () => rpc<QrToken>("issue_qr_token");
/** Staff: turn a scanned/typed QR into the passenger (name, balance) AND open a 2-minute window to board or top up that passenger. */
export const resolveQr = (text: string) => rpc<PassengerLookup>("resolve_qr", { p_token: text });
/** When does each bus reach this stop (traffic-adjusted)? Idle buses carry their planned time instead. */
export const getEta = (stopId: string) => rpc<EtaRow[]>("get_eta", { p_stop: stopId });
export const myCommission = () => rpc<CommissionSummary>("my_commission");
/** Crew/agent earnings today: commission on every digital boarding (conductor 3%, driver 1%) + top-up commission. The reason crew want the app. */
export const myEarnings = () => rpc<Earnings>("my_earnings");
/** Manager: digital vs cash per bus today, with a soft "review" flag when a bus's cash share is far above the fleet's. */
export const getRevenueOverview = () => rpc<RevenueRow[]>("get_revenue_overview");
export const commissionReport = () => rpc<CommissionRow[]>("commission_report");
export const settleCommission = (earnerId: string) => rpc<number>("settle_commission", { p_earner: earnerId });
/** Agent/manager adds cash points to a passenger. pkr: multiples of 20, max 5000. Agent float is deducted. */
export const agentTopUp = (passengerId: string, pkr: number) => rpc<AgentTopUpResult>("agent_top_up", { p_passenger: passengerId, p_pkr: pkr });
/** Manager only: credit anyone (e.g. give an agent their float). */
export const issuePoints = (userId: string, pkr: number) => rpc<number>("issue_points", { p_user: userId, p_pkr: pkr });
/** Future JazzCash/Easypaisa: creates a pending intent. The payment webhook (service role) credits it. UI is "coming soon". */
export const createPaymentIntent = (pkr: number, provider: "jazzcash" | "easypaisa") => rpc<string>("create_payment_intent", { p_pkr: pkr, p_provider: provider });
/** Per-stop traffic for a route: live speeds from our buses (samples > 0) or a time-of-day estimate. */
export const getTraffic = (routeId: string) => rpc<TrafficPoint[]>("get_traffic", { p_route: routeId });
/** Traffic of every route in one call (used by the journey planner). */
export const getTrafficAll = () => rpc<{ route_id: string; stop_id: string; seq: number; avg_kmh: number; samples: number }[]>("get_traffic_all");

// ---- passenger ----
export const endTrip = (tripId: string) => rpc<void>("end_trip", { p_trip: tripId });
export const triggerSos = (tripId: string) => rpc<void>("trigger_sos", { p_trip: tripId });
export const updateTripLocation = (token: string, lat: number, lng: number) =>
  rpc<void>("update_trip_location", { p_token: token, p_lat: lat, p_lng: lng });
export const fileComplaint = (a: { busId: string; category: ComplaintCategory; text?: string; tripId?: string; lat?: number; lng?: number }) =>
  rpc<string>("file_complaint", { p_bus: a.busId, p_category: a.category, p_text: a.text ?? null, p_trip: a.tripId ?? null, p_lat: a.lat ?? null, p_lng: a.lng ?? null });
export const rateStopSafety = (stopId: string, rating: number, note?: string) =>
  rpc<void>("rate_stop_safety", { p_stop: stopId, p_rating: rating, p_note: note ?? null });
export const getStopSafety = () => rpc<StopSafety[]>("get_stop_safety");

// ---- family (no login needed) ----
export const getTripPublic = (token: string) => rpc<PublicTrip | null>("get_trip_public", { p_token: token });

// ---- crew (conductor / driver) ----
export const boardTrip = (passengerId: string, busId: string, pickupStopId: string, dropStopId: string) =>
  rpc<BoardResult>("board_trip", { p_passenger: passengerId, p_bus: busId, p_pickup: pickupStopId, p_drop: dropStopId });
export const addCashRider = (busId: string) => rpc<number>("add_cash_rider", { p_bus: busId });
export const removeRider = (busId: string) => rpc<number>("remove_rider", { p_bus: busId });
export const adjustLadiesCount = (busId: string, delta: number) => rpc<number>("adjust_ladies_count", { p_bus: busId, p_delta: delta });
export const markBusFull = (busId: string) => rpc<void>("mark_bus_full", { p_bus: busId });
export const updateBusStop = (busId: string, stopId: string, event: "reached" | "departed") =>
  rpc<void>("update_bus_stop", { p_bus: busId, p_stop: stopId, p_event: event });
export const updateLocation = (busId: string, lat: number, lng: number) => rpc<void>("update_location", { p_bus: busId, p_lat: lat, p_lng: lng });
export const reportProblem = (busId: string, text: string, tag = "other", source: "text" | "voice" = "text") =>
  rpc<void>("report_problem", { p_bus: busId, p_text: text, p_tag: tag, p_source: source });

// ---- shared ----
export const reportRoadCut = (a: { kind: RoadKind; lat: number; lng: number; note?: string; routeId?: string }) =>
  rpc<string>("report_road_cut", { p_kind: a.kind, p_lat: a.lat, p_lng: a.lng, p_note: a.note ?? null, p_route: a.routeId ?? null });

// ---- manager ----
export const sendNextBus = (alertId: string) => rpc<void>("send_next_bus", { p_alert: alertId });
export const resolveRoadCut = (reportId: string) => rpc<void>("resolve_road_cut", { p_report: reportId });
export const updateComplaint = (id: string, status: Complaint["status"], note?: string) =>
  rpc<void>("update_complaint", { p_id: id, p_status: status, p_note: note ?? null });
export const getDriverScorecard = () => rpc<DriverScore[]>("get_driver_scorecard");

// ---- reads (RLS protects these; use .select directly or these helpers) ----
export async function listBuses(): Promise<Bus[]> {
  const { data, error } = await supabase.from("buses").select("*").order("number");
  if (error) throw new Error(error.message);
  return data as Bus[];
}

/** Subscribe to realtime changes on a table. Returns an unsubscribe function. */
export function onTableChange(table: string, cb: () => void) {
  const ch = supabase.channel(`rt-${table}-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table }, cb)
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}

// ---- Gemini voice problem report (driver speaks, Gemini returns tag + clean text) ----
export interface VoiceResult { text: string; tag: string; roadCut: { kind: RoadKind; place: string } | null }
/** blob: audio from MediaRecorder. Then call reportProblem(busId, r.text, r.tag, "voice") with the result. */
export async function analyzeVoiceReport(blob: Blob): Promise<VoiceResult> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("sign in required");
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const res = await fetch("/api/problem-voice", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ audioBase64: btoa(bin), mimeType: (blob.type || "audio/webm").split(";")[0] }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "voice report failed");
  return json as VoiceResult;
}

// ---- crew protection: report an abusive passenger (needs a live scan), manager review ----
export type PassengerReportCategory = "abuse" | "harassment" | "violence" | "fare_evasion" | "other";
export const reportPassenger = (a: { passengerId?: string | null; busId: string; category: PassengerReportCategory; text?: string }) =>
  rpc<{ id: string; reports_30d: number }>("report_passenger", { p_passenger: a.passengerId ?? null, p_bus: a.busId, p_category: a.category, p_text: a.text ?? null });
export const updatePassengerReport = (id: string, status: "open" | "reviewing" | "resolved", note?: string) => rpc<void>("update_passenger_report", { p_id: id, p_status: status, p_note: note ?? null });
export const getFlaggedPassengers = () => rpc<{ passenger_id: string; passenger_name: string; reports_30d: number; last_report: string; categories: string }[]>("get_flagged_passengers");
export const getCrewScorecard = () => rpc<{ person_id: string; person_name: string; role: string; bus_number: string | null; total: number; open: number; harassment: number; rash_driving: number }[]>("get_crew_scorecard");
