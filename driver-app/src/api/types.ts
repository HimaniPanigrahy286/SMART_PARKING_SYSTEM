export type Uuid = string;
export type IsoUtc = string;

export type DataState = "live" | "stale" | "unavailable" | "unknown";
export type Provenance = "observed" | "historical" | "forecast" | "manual" | "simulated";
export type CrowdLevel = "low" | "moderate" | "high" | "very_high" | "unknown";
export type Occupancy = "occupied" | "free" | "unknown";
export type Reliability = "unavailable" | "low" | "medium" | "high";
export type PredictionStatus = "ok" | "low_reliability" | "unavailable";
export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show"
  | "expired";
export type Role = "driver" | "business_operator" | "municipal_admin" | "field_operator" | "system_admin";
export type BayType = "regular" | "loading";
export type VehicleCategory = "two_wheeler" | "car" | "van" | "truck" | "bus";

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: Record<string, any> | null;
  request_id: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
}

export interface UserOut {
  id: Uuid;
  email: string;
  full_name: string;
  phone: string | null;
  status: "pending" | "approved" | "suspended";
  roles: Role[];
  created_at: IsoUtc;
}

export interface ZoneOut {
  id: Uuid;
  city_id: Uuid;
  name: string;
  kind: "parking" | "loading" | "mixed";
  centroid: LatLon;
  operating_schedule: Record<string, string[][]> | null;
  crowd_thresholds_configured: boolean;
  reservations_enabled: boolean;
  capacity: number;
  is_active: boolean;
}

export interface ZoneLiveOut {
  zone_id: Uuid;
  available_bays: number | null;
  occupied_bays: number | null;
  unknown_bays: number;
  data_state: DataState;
  observed_at: IsoUtc | null;
  provenance: Provenance;
}

export interface FeeOut {
  rate_per_hour: number | string;
  currency: string;
  bay_type: BayType;
}

export interface FacilityOut {
  id: Uuid;
  zone_id: Uuid;
  name: string;
  kind: "facility" | "roadside";
  location: LatLon;
  supports_reservation: boolean;
  address: string | null;
  fee: FeeOut | null;
}

export interface BayOut {
  id: Uuid;
  facility_id: Uuid;
  code: string;
  bay_type: BayType;
  location: LatLon;
  permitted_vehicle_categories: VehicleCategory[];
  restrictions: Record<string, any> | null;
  out_of_service: boolean;
}

export interface BayStatusOut {
  bay_id: Uuid;
  occupancy: Occupancy;
  reserved: boolean;
  observed_at: IsoUtc | null;
  data_state: DataState;
  provenance: Provenance;
}

export interface BayWithStatus {
  bay: BayOut;
  status: BayStatusOut;
}

export interface NearbyZoneOut {
  zone: ZoneOut;
  distance_m: number;
  available_bays: number | null;
  occupied_bays: number | null;
  unknown_bays: number;
  data_state: DataState;
  observed_at: IsoUtc | null;
  provenance: Provenance;
}

export interface CrowdCurrentOut {
  zone_id: Uuid;
  level: CrowdLevel;
  occupancy_pct: number | null;
  vehicles: number | null;
  pedestrians: number | null;
  observed_at: IsoUtc | null;
  data_state: DataState;
  provenance: Provenance;
}

export interface SeriesPoint {
  ts: IsoUtc;
  value: number | null;
  quality: string;
}

export interface SeriesOut {
  zone_id: Uuid;
  metric: "vehicles" | "pedestrians" | "occupancy_pct" | "density";
  interval_min: number;
  points: SeriesPoint[];
  provenance: Provenance;
}

export interface HourStat {
  hour: number;
  mean: number | null;
  p90: number | null;
}

export interface WeekdayStat {
  weekday: number;
  mean: number | null;
}

export interface PeakHoursOut {
  zone_id: Uuid;
  metric: string;
  by_hour: HourStat[];
  by_weekday: WeekdayStat[];
  n_days: number;
  provenance: Provenance;
}

export interface ForecastPoint {
  target_ts: IsoUtc;
  mean: number;
  lower: number | null;
  upper: number | null;
}

export interface ForecastOut {
  zone_id: Uuid;
  target: "occupancy_pct" | "vehicle_count" | "pedestrian_count";
  status: PredictionStatus;
  reason: string | null;
  model_version: string | null;
  trained_on: "simulated" | "observed" | "mixed" | "none" | null;
  generated_at: IsoUtc | null;
  interval_level: number | null;
  points: ForecastPoint[];
  provenance: Provenance;
}

export interface AvailabilityOut {
  zone_id: Uuid;
  status: PredictionStatus;
  reason: string | null;
  probability: number | null;
  expected_available: number | null;
  expected_occupancy_pct: number | null;
  crowd_level: CrowdLevel;
  requested_arrival_time: IsoUtc;
  estimated_arrival_time: IsoUtc;
  generated_at: IsoUtc;
  data_freshness_s: number | null;
  data_state: DataState;
  reliability: Reliability;
  uncertainty: { lower: number | null; upper: number | null } | null;
  method: string;
  n_simulations: number | null;
  provenance: Provenance;
}

export interface TimeWindow {
  start: IsoUtc;
  end: IsoUtc;
  probability: number | null;
  crowd_level: CrowdLevel;
}

export interface RecommendationItem {
  zone: ZoneOut;
  rank: number;
  probability: number | null;
  distance_m: number | null;
  travel_time_s: number | null;
  score: number;
  reasons: string[];
}

export interface RecommendationOut {
  origin: LatLon;
  arrival_time: IsoUtc;
  items: RecommendationItem[];
  best_windows: TimeWindow[];
  status: PredictionStatus;
}

export interface DeliveryInfo {
  description?: string | null;
  expected_arrival?: IsoUtc | null;
  goods_type?: string | null;
}

export interface ReservationOut {
  id: Uuid;
  reference: string;
  kind: "parking" | "loading";
  bay_id: Uuid;
  status: ReservationStatus;
  start: IsoUtc;
  end: IsoUtc;
  vehicle_category: VehicleCategory;
  business_id: Uuid | null;
  delivery_info: DeliveryInfo | null;
  created_at: IsoUtc;
  updated_at: IsoUtc;
  checked_in_at: IsoUtc | null;
  started_at: IsoUtc | null;
  completed_at: IsoUtc | null;
  cancelled_at: IsoUtc | null;
}

export interface ParkingReservationCreate {
  facility_id: Uuid;
  start: IsoUtc;
  end: IsoUtc;
  vehicle_category: VehicleCategory;
  vehicle_id?: Uuid | null;
}

export interface LoadingReservationCreate {
  zone_id: Uuid;
  bay_id?: Uuid | null;
  start: IsoUtc;
  end: IsoUtc;
  vehicle_category: VehicleCategory;
  vehicle_id?: Uuid | null;
  delivery_info: DeliveryInfo;
}

export interface SlotOut {
  bay_id: Uuid;
  start: IsoUtc;
  end: IsoUtc;
}

export type LiveEvent =
  | { event: "bay_changed"; data: { bay_id: Uuid; zone_id: Uuid; occupancy: Occupancy; observed_at: IsoUtc } }
  | { event: "zone_summary" | "crowd_changed" | "forecast_updated"; data: { zone_id: Uuid } }
  | { event: "device_health"; data: { camera_id: Uuid; state: string } }
  | { event: "maintenance_changed"; data: { camera_id: Uuid } }
  | { event: "reservation_changed"; data: { reservation_id: Uuid; kind: "parking" | "loading" } }
  | { event: "notification"; data: { id: Uuid } }
  | { event: "auth_expired" | "resync"; data: Record<string, never> };
