// Stand-alone data layer for the business portal. web/src/api/ belongs to another owner,
// so this file carries its own USE_MOCK guard, mock state and error translator.
import { useEffect, useRef } from "react";
import type {
  BayOut,
  LiveEvent,
  Page,
  ReservationOut,
  ReservationStatus,
  ZoneOut,
} from "../api/types";
import { useLiveStream } from "../realtime/useLiveStream";

// TEMP until types.ts updated
export type BusinessVehicleCategory =
  | "two_wheeler"
  | "car"
  | "auto_rickshaw"
  | "lcv"
  | "hcv"
  | "bus";

// TEMP until types.ts updated
export interface BusinessBayOut extends Omit<BayOut, "permitted_vehicle_categories"> {
  permitted_vehicle_categories: BusinessVehicleCategory[];
}

// TEMP until types.ts updated
export interface BusinessLoadingReservationCreate {
  zone_id: string;
  bay_id?: string | null;
  business_id: string;
  vehicle_category: BusinessVehicleCategory;
  start: string;
  end: string;
  delivery_manifest_ref?: string | null;
}

// TEMP until types.ts updated
export interface BusinessReservationOut extends Omit<ReservationOut, "vehicle_category"> {
  vehicle_category: BusinessVehicleCategory;
}

/**
 * USE_MOCK: Set to false to cut over to live FastAPI backend (/api/v1).
 * When true, businessApi serves rich in-memory Bhubaneswar loading mock data with overlap validation.
 */
export const USE_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== "false";
const API_BASE = "/api/v1";

export const theme = {
  bg: "#0F172A",
  panel: "#1E293B",
  border: "#334155",
  text: "#F8FAFC",
  muted: "#94A3B8",
  accent: "#0284C7",
  accentText: "#38BDF8",
  danger: "#FCA5A5",
  dangerBg: "#450A0A",
};

// ---------- errors ----------
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

/** Same wording as the driver app: one translator, one 409 message. */
export function describeApiError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409 && err.code === "BOOKING_OVERLAP") return "No bay is free for that time — choose another slot";
    if (err.status === 409) return err.message || "Conflict: the slot or status is no longer available.";
    if (err.status === 401) return "Session expired. Please sign in again.";
    if (err.status === 403) return "Access denied.";
    if (err.status === 404) return err.message || "Resource not found.";
    if (err.status === 422) return err.message || "Invalid input.";
    if (err.status === 429) return "Too many requests. Please wait a moment.";
    return err.message || "Server error occurred.";
  }
  if (err instanceof Error) return err.message;
  return "An unexpected error occurred.";
}

// ---------- IST helpers (storage is UTC, display is Asia/Kolkata) ----------
export const IST = "Asia/Kolkata";
export const istYmd = (d: Date): string => d.toLocaleDateString("en-CA", { timeZone: IST });
export const istInstant = (ymd: string, hhmm: string): string => new Date(`${ymd}T${hhmm}:00+05:30`).toISOString();
export const fmtIstTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false });
export const fmtIstDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: IST, day: "numeric", month: "short" });
export const fmtIstRange = (s: string, e: string): string => `${fmtIstTime(s)} – ${fmtIstTime(e)}`;

// ---------- status helpers ----------
export const ACTIVE_STATUSES: ReservationStatus[] = ["pending", "confirmed", "checked_in", "in_progress"];
export const CANCELLED_STATUSES: ReservationStatus[] = ["cancelled", "no_show", "expired"];
export const VEHICLE_CATEGORIES: BusinessVehicleCategory[] = [
  "two_wheeler",
  "car",
  "auto_rickshaw",
  "lcv",
  "hcv",
  "bus",
];

// ---------- transport ----------
let tokenGetter: () => string | null = () => null;
/** Optional: let the host app hand over its in-memory access token. */
export function configureBusinessApi(opts: { getToken: () => string | null }): void {
  tokenGetter = opts.getToken;
}

interface Opts {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
}

export async function bizApi<T>(path: string, opts: Opts = {}): Promise<T> {
  if (USE_MOCK) return mockRequest<T>(path, opts);

  const q = opts.query
    ? "?" +
      Object.entries(opts.query)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join("&")
    : "";

  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const token = tokenGetter();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}${q}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: "include",
    });
  } catch (netErr) {
    if (import.meta.env.DEV) {
      // If backend is currently offline in development, fall back to mock state
      console.warn(`[bizApi] Live backend unreachable at ${path}, falling back to mock:`, netErr);
      return mockRequest<T>(path, opts);
    }
    throw new ApiError(0, "NETWORK_ERROR", netErr instanceof Error ? netErr.message : "Network error");
  }

  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  if (!res.ok) {
    throw new ApiError(res.status, json?.error?.code ?? `HTTP_${res.status}`, json?.error?.message ?? res.statusText);
  }
  return json as T;
}

// ---------- reservation_changed fan-out ----------
type Listener = () => void;
const listeners = new Set<Listener>();
export const notifyReservationChanged = (): void => listeners.forEach((l) => l());

/**
 * Calls `onChange` when a reservation changes.
 * Integrates live SSE stream via useLiveStream hook for reservation_changed events,
 * and maintains local emitter + 15s polling fallback.
 */
export function useReservationEvents(onChange: () => void): void {
  const ref = useRef(onChange);
  ref.current = onChange;

  // Bind live SSE stream hook when available
  useLiveStream({
    onEvent: (event: LiveEvent) => {
      if (event.event === "reservation_changed") {
        ref.current();
      }
    },
    onResync: () => {
      ref.current();
    },
    enabled: !USE_MOCK,
  });

  useEffect(() => {
    const l: Listener = () => ref.current();
    listeners.add(l);
    const timer = USE_MOCK ? null : window.setInterval(l, 15000);
    return () => {
      listeners.delete(l);
      if (timer !== null) window.clearInterval(timer);
    };
  }, []);
}

// ---------- mock backend ----------
const ZONES: ZoneOut[] = [
  { id: "lz-1", city_id: "c1", name: "Unit-1 Market Loading Bay", kind: "loading", centroid: { lat: 20.2698, lon: 85.8407 }, operating_schedule: { all: [["06:00", "22:00"]] }, crowd_thresholds_configured: true, reservations_enabled: true, capacity: 3, is_active: true },
  { id: "lz-2", city_id: "c1", name: "Saheed Nagar Delivery Dock", kind: "mixed", centroid: { lat: 20.2935, lon: 85.8512 }, operating_schedule: { all: [["08:00", "22:00"]] }, crowd_thresholds_configured: true, reservations_enabled: true, capacity: 3, is_active: true },
  { id: "pz-1", city_id: "c1", name: "Janpath Parking (not loading)", kind: "parking", centroid: { lat: 20.2708, lon: 85.8436 }, operating_schedule: null, crowd_thresholds_configured: true, reservations_enabled: true, capacity: 40, is_active: true },
];

const bays = (zoneId: string): BusinessBayOut[] =>
  [1, 2, 3].map((n) => ({
    id: `${zoneId}-bay${n}`,
    facility_id: `${zoneId}-fac`,
    code: `L${n}`,
    bay_type: "loading" as const,
    location: { lat: 20.27, lon: 85.84 },
    permitted_vehicle_categories: ["lcv", "hcv", "auto_rickshaw"],
    restrictions: null,
    out_of_service: n === 3,
  }));

const zoneOfBay = (bayId: string): string => bayId.split("-bay")[0] ?? "";
const BLOCKING: ReservationStatus[] = ["pending", "confirmed", "checked_in", "in_progress"];
const overlaps = (aS: string, aE: string, bS: string, bE: string): boolean =>
  new Date(aS).getTime() < new Date(bE).getTime() && new Date(aE).getTime() > new Date(bS).getTime();

function seed(): BusinessReservationOut[] {
  const day = istYmd(new Date());
  const now = new Date().toISOString();
  const mk = (n: number, bay: string, status: ReservationStatus, s: string, e: string): BusinessReservationOut => ({
    id: `lres-${n}`, reference: `LD-SEED${n}`, kind: "loading", bay_id: bay, status,
    start: istInstant(day, s), end: istInstant(day, e), vehicle_category: "lcv", business_id: "biz-demo",
    delivery_info: null,
    created_at: now, updated_at: now, checked_in_at: null, started_at: null, completed_at: null, cancelled_at: null,
  });
  return [
    mk(1, "lz-1-bay1", "confirmed", "09:00", "10:00"),
    mk(2, "lz-1-bay2", "checked_in", "10:00", "11:00"),
    mk(3, "lz-1-bay1", "in_progress", "11:00", "12:00"),
    mk(4, "lz-1-bay2", "completed", "08:00", "09:00"),
    mk(5, "lz-1-bay1", "cancelled", "14:00", "15:00"),
    mk(6, "lz-2-bay1", "pending", "12:00", "13:00"),
  ];
}
const store: BusinessReservationOut[] = seed();

const NEXT: Partial<Record<ReservationStatus, ReservationStatus[]>> = {
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["in_progress", "cancelled"],
  in_progress: ["completed"],
};

async function mockRequest<T>(path: string, o: Opts): Promise<T> {
  await new Promise((r) => setTimeout(r, 120));
  const out = (v: unknown): T => v as T;
  const seg = path.split("/");

  if (path === "/loading/zones") return out(ZONES);
  if (path.startsWith("/loading/zones/") && path.endsWith("/bays")) return out(bays(seg[3] ?? ""));

  if (path === "/loading/reservations") {
    if (o.method === "POST") {
      const b = o.body as BusinessLoadingReservationCreate;
      if (new Date(b.end).getTime() <= new Date(b.start).getTime()) throw new ApiError(422, "VALIDATION_ERROR", "End must be after start.");
      const cands = bays(b.zone_id).filter((x) => !x.out_of_service && x.permitted_vehicle_categories.includes(b.vehicle_category) && (!b.bay_id || x.id === b.bay_id));
      const bay = cands.find((x) => !store.some((r) => r.bay_id === x.id && BLOCKING.includes(r.status) && overlaps(r.start, r.end, b.start, b.end)));
      if (!bay) throw new ApiError(409, "BOOKING_OVERLAP", "Booking conflicts with an existing reservation.");
      const now = new Date().toISOString();
      const res: BusinessReservationOut = {
        id: `lres-${Date.now()}`, reference: `LD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, kind: "loading",
        bay_id: bay.id, status: "confirmed", start: b.start, end: b.end, vehicle_category: b.vehicle_category, business_id: b.business_id || "biz-demo",
        delivery_info: null, created_at: now, updated_at: now, checked_in_at: null, started_at: null, completed_at: null, cancelled_at: null,
      };
      store.unshift(res);
      notifyReservationChanged();
      return out(res);
    }
    const zoneId = o.query?.zone_id ? String(o.query.zone_id) : null;
    const items = store.filter((r) => !zoneId || zoneOfBay(r.bay_id) === zoneId);
    const page: Page<BusinessReservationOut> = { items, total: items.length, limit: 100, offset: 0 };
    return out(page);
  }

  if (path.startsWith("/loading/reservations/") && path.endsWith("/status")) {
    const r = store.find((x) => x.id === seg[3]);
    if (!r) throw new ApiError(404, "NOT_FOUND", "Reservation not found");
    const to = (o.body as { to_status: ReservationStatus }).to_status;
    if (!NEXT[r.status]?.includes(to)) throw new ApiError(409, "INVALID_TRANSITION", `Cannot move from ${r.status} to ${to}.`);
    const now = new Date().toISOString();
    r.status = to;
    r.updated_at = now;
    if (to === "checked_in") r.checked_in_at = now;
    if (to === "in_progress") r.started_at = now;
    if (to === "completed") r.completed_at = now;
    if (to === "cancelled") r.cancelled_at = now;
    notifyReservationChanged();
    return out(r);
  }

  throw new ApiError(404, "NOT_FOUND", `Mock has no route for ${path}`);
}
