// Hand-written row types for the tables we use. Regenerate full types later with:
//   npx supabase gen types typescript --project-id dqgxowqslrsepgberibe
export type Role = "passenger" | "conductor" | "driver" | "manager" | "agent";

export interface Profile { id: string; name: string; role: Role; points: number; lang: "en" | "ur"; gender: "female" | "male" | "other" | null }
export interface Route { id: string; code: string; name: string; color: string; total_km: number | null; free_flow_min: number | null; pink_service?: boolean }
export interface Stop { id: string; route_id: string; name: string; lat: number; lng: number; seq: number; km: number | null }
export interface Bus {
  id: string; number: string; route_id: string; capacity: number; rider_count: number;
  status: "idle" | "running" | "full" | "problem"; current_stop_seq: number;
  lat: number | null; lng: number | null; loc_updated_at: string | null;
  speed_kmh: number | null; service?: "regular" | "pink"; ladies_capacity: number; ladies_count: number; driver_id: string | null; conductor_id: string | null;
}
export interface BusStopTime { bus_id: string; stop_id: string; planned_time: string; reached_at: string | null; departed_at: string | null }
export interface Trip {
  id: string; passenger_id: string; bus_id: string; destination_stop_id: string | null; boarded_at: string;
  ended_at: string | null; fare: number; fare_pkr: number | null; distance_km: number | null; pickup_stop_id: string | null; share_token: string; sos_at: string | null; last_lat: number | null; last_lng: number | null; last_loc_at: string | null;
}
export interface PointEntry { id: string; user_id: string; amount: number; pkr: number | null; method: string | null; type: "topup" | "fare" | "bonus" | "transfer" | "refund"; trip_id: string | null; created_at: string }
export interface DispatchAlert { id: string; bus_id: string; reason: string; created_at: string; handled: boolean }
export interface Problem { id: string; bus_id: string; text: string; tag: string; source: "text" | "voice"; created_at: string }
export interface RoadReport { id: string; kind: RoadKind; lat: number; lng: number; note: string | null; route_id: string | null; created_at: string; expires_at: string; resolved: boolean }
export type RoadKind = "water" | "gas" | "power" | "telecom" | "construction" | "accident" | "other";
export type ComplaintCategory = "rash_driving" | "rude_behaviour" | "overcharging" | "harassment" | "late_or_skipped_stop" | "dirty_or_unsafe_bus" | "other";
export interface Complaint {
  id: string; bus_id: string; trip_id: string | null; reporter_id: string; driver_id: string | null; category: ComplaintCategory;
  priority: boolean; text: string | null; lat: number | null; lng: number | null; status: "open" | "reviewing" | "resolved";
  manager_note: string | null; created_at: string;
}
export interface BoardResult { trip_id: string; fare: number; fare_pkr: number; km: number; share_token: string; passenger: string; repeat: boolean; bonus: number; balance: number }
export interface PublicTrip {
  ended: boolean; bus_number: string; route_code: string; sos?: boolean;
  rider_lat?: number | null; rider_lng?: number | null; rider_updated_at?: string | null;
  bus_lat?: number | null; bus_lng?: number | null; bus_updated_at?: string | null;
  route_name?: string; bus_speed_kmh?: number | null; gps_fresh?: boolean; pickup?: string | null; destination?: string | null; next_stop?: string | null;
  progress_pct?: number | null; passed_destination?: boolean; eta_minutes?: number | null; eta_time?: string | null; eta_level?: "free" | "slow" | "jam" | null; eta_source?: "live" | "estimate" | null;
}
export interface DriverScore { driver_id: string; driver_name: string; bus_number: string | null; total: number; open: number; harassment: number; rash_driving: number }
export interface StopSafety { stop_id: string; avg_rating: number; votes: number }

/** 1 point = Rs pkr_per_point (default 80). Up to short_km: short fare, beyond: long fare. */
export interface FareConfig { pkr_per_point: number; short_km: number; short_fare_pkr: number; long_fare_pkr: number; empty_bus_bonus_points: number; empty_bus_threshold_pct: number }
export interface FareQuote { km: number; pkr: number; points: number; pickup: string; drop: string }
export interface AgentTopUpResult { passenger: string; points_added: number; pkr: number; balance: number; commission_pkr: number }
export interface PassengerLookup { id: string; name: string; points: number; gender: string | null }
export interface TrafficPoint { stop_id: string; stop_name: string; seq: number; avg_kmh: number; samples: number; level: "free" | "slow" | "jam"; source: "live" | "estimate" }
export interface QrToken { token: string; expires_at: string }
export interface EtaRow { bus_id: string; bus_number: string; status: string; stops_away: number; minutes: number; eta_time: string; planned_time: string | null; level: "free" | "slow" | "jam"; source: "live" | "estimate" }
export interface CommissionSummary { today_pkr: number; today_count: number; pending_pkr: number; total_pkr: number }
export interface CommissionRow { earner_id: string; earner_name: string; role: string; topups: number; topup_pkr: number; commission_pkr: number; pending_pkr: number; boarding_commission: number; topup_commission: number }
export interface Earnings { today_pkr: number; week_pkr: number; pending_pkr: number; today_boarding_pkr: number; today_topup_pkr: number; today_bonus_pkr: number; boardings_today: number; topups_today: number }
export interface RevenueRow { bus_number: string; route_code: string; crew: string | null; digital_boardings: number; digital_pkr: number; cash_riders: number; cash_share_pct: number; fleet_cash_share_pct: number; review: boolean }
