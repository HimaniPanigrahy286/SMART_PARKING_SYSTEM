import { AppState, AppStateStatus } from "react-native";
import EventSource from "react-native-sse";
import { SessionStore } from "../auth/SessionStore";
import {
  ApiErrorBody,
  AvailabilityOut,
  BayOut,
  CrowdCurrentOut,
  FacilityOut,
  LiveEvent,
  LoadingReservationCreate,
  NearbyZoneOut,
  ParkingReservationCreate,
  RecommendationOut,
  ReservationOut,
  ReservationStatus,
  SlotOut,
  TokenPair,
  UserOut,
  VehicleCategory,
  ZoneLiveOut,
  ZoneOut,
} from "./types";

/**
 * Standalone demo & test mode: enabled only in __DEV__ unless EXPO_PUBLIC_USE_MOCK=false.
 */
export const USE_MOCK = __DEV__ && process.env.EXPO_PUBLIC_USE_MOCK !== "false";
export const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE ||
  process.env.EXPO_PUBLIC_API_URL ||
  "http://10.0.2.2:8000/api/v1";

function assertHttpsInProd(): void {
  if (!__DEV__ && !API_BASE.startsWith("https://")) {
    throw new ApiError(0, "INSECURE_TRANSPORT", "HTTPS is required outside development.");
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;
  requestId: string | null;

  constructor(status: number, code: string, message: string, details: unknown = null, requestId: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

/**
 * Single shared error translator across screens.
 * Mandated architectural rule: Map HTTP 409 BOOKING_OVERLAP to
 * "No bay is free for that time — choose another slot"
 */
export function describeApiError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409 && err.code === "BOOKING_OVERLAP") {
      return "No bay is free for that time — choose another slot";
    }
    if (err.status === 409) {
      return err.message || "Conflict: The slot or status is no longer available.";
    }
    if (err.status === 401) {
      if (err.code === "AUTH_INVALID_CREDENTIALS") {
        return "Invalid email or password.";
      }
      if (err.code === "AUTH_TOKEN_EXPIRED") {
        return "Session expired. Please log in again.";
      }
      return "Authentication required.";
    }
    if (err.status === 403) {
      if (err.code === "ACCOUNT_PENDING_APPROVAL") {
        return "Your account is waiting for approval.";
      }
      return "Access denied.";
    }
    if (err.status === 404) {
      return err.message || "Resource not found.";
    }
    if (err.status === 422) {
      return err.message || "Invalid input data.";
    }
    if (err.status === 429) {
      const detailsObj =
        typeof err.details === "object" && err.details !== null
          ? (err.details as { retry_after_s?: number })
          : null;
      const retryAfter = detailsObj?.retry_after_s ? ` (retry in ${detailsObj.retry_after_s}s)` : "";
      return `Too many requests. Please wait a moment${retryAfter}.`;
    }
    if (err.status === 503) {
      return "Service temporarily unavailable. Please try again later.";
    }
    return err.message || "Server error occurred.";
  }

  if (err instanceof Error) {
    if (err.message.includes("Network request failed") || err.message.includes("network")) {
      return "Unable to reach server. Please check your internet connection.";
    }
    return err.message;
  }

  return "An unexpected error occurred.";
}

// In-memory token storage (Access token NEVER stored in persistent storage)
let inMemoryAccessToken: string | null = null;
let inMemoryAccessExpiry: number | null = null;
let refreshPromise: Promise<boolean> | null = null;

const authLostListeners: Array<() => void> = [];

export function onAuthLost(listener: () => void): () => void {
  authLostListeners.push(listener);
  return () => {
    const idx = authLostListeners.indexOf(listener);
    if (idx >= 0) authLostListeners.splice(idx, 1);
  };
}

async function notifyAuthLost(): Promise<void> {
  inMemoryAccessToken = null;
  inMemoryAccessExpiry = null;
  await SessionStore.clear();
  authLostListeners.forEach((fn) => fn());
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null, expiresInSec = 900): void {
  inMemoryAccessToken = token;
  if (token) {
    inMemoryAccessExpiry = Date.now() + expiresInSec * 1000;
  } else {
    inMemoryAccessExpiry = null;
  }
}

/**
 * Single-flight token refresh rotation
 */
export async function refreshTokens(): Promise<boolean> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const storedRefresh = await SessionStore.load();
      if (!storedRefresh) {
        await notifyAuthLost();
        return false;
      }

      if (USE_MOCK) {
        const mockPair: TokenPair = {
          access_token: `mock_access_${Date.now()}`,
          refresh_token: `mock_refresh_${Date.now()}`,
          token_type: "bearer",
          expires_in: 900,
        };
        setAccessToken(mockPair.access_token, mockPair.expires_in);
        await SessionStore.save(mockPair.refresh_token);
        return true;
      }

      assertHttpsInProd();
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: storedRefresh }),
      });

      if (!res.ok) {
        await notifyAuthLost();
        return false;
      }

      const data: TokenPair = await res.json();
      setAccessToken(data.access_token, data.expires_in);
      await SessionStore.save(data.refresh_token);
      return true;
    } catch {
      await notifyAuthLost();
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestInitOptions {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  auth?: boolean;
}

/**
 * Main typed REST API client
 */
// Circuit-breaker for snappy offline UX: if live backend is unreachable, route to mock immediately for 10s
let lastBackendFailureTime = 0;
const CIRCUIT_BREAKER_COOLDOWN_MS = 10000;

export async function api<T>(path: string, options: RequestInitOptions = {}): Promise<T> {
  if (USE_MOCK) {
    return handleMockRequest<T>(path, options);
  }

  assertHttpsInProd();

  // In development, fast-fail to mock router for 10s if local backend is unreachable
  if (__DEV__ && Date.now() - lastBackendFailureTime < CIRCUIT_BREAKER_COOLDOWN_MS) {
    return handleMockRequest<T>(path, options);
  }

  const { method = "GET", body, query, auth = true } = options;

  // Pre-expiry rotation check (10 seconds margin)
  if (auth && inMemoryAccessToken && inMemoryAccessExpiry && Date.now() > inMemoryAccessExpiry - 10000) {
    await refreshTokens();
  }

  const queryString = query
    ? "?" +
      Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join("&")
    : "";

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth && inMemoryAccessToken) {
    headers["Authorization"] = `Bearer ${inMemoryAccessToken}`;
  }

  const url = `${API_BASE}${path}${queryString}`;

  let res: Response;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 2500) : null;

  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller?.signal,
    });
    if (timeoutId) clearTimeout(timeoutId);
    lastBackendFailureTime = 0; // Backend is healthy
  } catch (networkErr) {
    if (timeoutId) clearTimeout(timeoutId);
    if (__DEV__) {
      lastBackendFailureTime = Date.now();
      console.warn(`[API] Network request to ${url} failed or timed out, falling back to mock:`, networkErr);
      return handleMockRequest<T>(path, options);
    }
    throw new ApiError(0, "NETWORK_ERROR", networkErr instanceof Error ? networkErr.message : "Network request failed");
  }

  // Handle 401 expired rotation retry
  if (res.status === 401 && auth) {
    let errBody: { error?: { code?: string } } | null = null;
    try {
      errBody = (await res.clone().json()) as { error?: { code?: string } };
    } catch {
      // ignore
    }

    if (errBody?.error?.code === "AUTH_TOKEN_EXPIRED") {
      const refreshed = await refreshTokens();
      if (refreshed && inMemoryAccessToken) {
        headers["Authorization"] = `Bearer ${inMemoryAccessToken}`;
        res = await fetch(url, {
          method,
          headers,
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
      }
    }
  }

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const resJson = await res.json().catch(() => null);

  if (!res.ok) {
    const errorBody: ApiErrorBody = resJson?.error || {
      code: "HTTP_" + res.status,
      message: res.statusText || "Request failed",
      details: null,
      request_id: "client-generated",
    };
    const details =
      errorBody.details && typeof errorBody.details === "object" && !Array.isArray(errorBody.details)
        ? (errorBody.details as Record<string, any>)
        : null;
    throw new ApiError(res.status, errorBody.code, errorBody.message, details, errorBody.request_id);
  }

  return resJson as T;
}

type SseCustomEvent =
  | "bay_changed"
  | "zone_summary"
  | "crowd_changed"
  | "forecast_updated"
  | "device_health"
  | "maintenance_changed"
  | "reservation_changed"
  | "notification"
  | "auth_expired"
  | "resync";

const SSE_EVENTS: SseCustomEvent[] = [
  "bay_changed",
  "zone_summary",
  "crowd_changed",
  "forecast_updated",
  "device_health",
  "maintenance_changed",
  "reservation_changed",
  "notification",
  "auth_expired",
  "resync",
];

/**
 * SSE Live Stream connection manager using react-native-sse
 * Subscribes while focused, pauses on background, auto-reconnects with Last-Event-ID
 */
export function openStream(opts: {
  onEvent: (event: LiveEvent) => void;
  onResync?: () => void;
  onState?: (connected: boolean) => void;
}): () => void {
  let isClosed = false;
  let eventSource: EventSource<SseCustomEvent> | null = null;
  let lastEventId: string | null = null;
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  let retryCount = 0;
  let mockInterval: ReturnType<typeof setInterval> | null = null;

  if (USE_MOCK) {
    opts.onState?.(true);
    // Periodically simulate SSE events (e.g., occasional occupancy changes in mock mode)
    mockInterval = setInterval(() => {
      if (isClosed) return;
      const targetZoneId = "zone-1-janpath";
      opts.onEvent({
        event: "bay_changed",
        data: {
          bay_id: "bay-101",
          zone_id: targetZoneId,
          occupancy: Math.random() > 0.5 ? "occupied" : "free",
          observed_at: new Date().toISOString(),
        },
      });
      opts.onEvent({
        event: "zone_summary",
        data: { zone_id: targetZoneId },
      });
    }, 12000);

    return () => {
      isClosed = true;
      if (mockInterval) clearInterval(mockInterval);
      opts.onState?.(false);
    };
  }

  function connect() {
    if (isClosed) return;
    if (!__DEV__ && !API_BASE.startsWith("https://")) {
      opts.onState?.(false);
      return;
    }

    const token = getAccessToken();
    const headers: Record<string, string> = {
      Accept: "text/event-stream",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    if (lastEventId) {
      headers["Last-Event-ID"] = lastEventId;
    }

    try {
      eventSource = new EventSource<SseCustomEvent>(`${API_BASE}/stream`, {
        headers,
        pollingInterval: 0,
      });

      eventSource.addEventListener("open", () => {
        retryCount = 0;
        opts.onState?.(true);
      });

      const handleIncoming = (e: { type?: string; data?: string | null; lastEventId?: string | null }) => {
        if (e.lastEventId) {
          lastEventId = e.lastEventId;
        }
        try {
          const payload = e.data ? JSON.parse(e.data) : {};
          if (e.type === "auth_expired") {
            disconnect();
            refreshTokens().then((ok) => {
              if (ok) connect();
            });
            return;
          }
          if (e.type === "resync") {
            opts.onResync?.();
            return;
          }
          opts.onEvent({ event: e.type, data: payload } as LiveEvent);
        } catch {
          // ignore malformed
        }
      };

      SSE_EVENTS.forEach((evName) => {
        eventSource?.addEventListener(evName, handleIncoming);
      });

      eventSource.addEventListener("error", () => {
        opts.onState?.(false);
        disconnect();
        if (!isClosed) {
          const delay = Math.min(1000 * Math.pow(2, retryCount), 30000) + Math.random() * 500;
          retryCount++;
          reconnectTimeout = setTimeout(connect, delay);
        }
      });
    } catch {
      opts.onState?.(false);
    }
  }

  function disconnect() {
    if (eventSource) {
      eventSource.removeAllEventListeners();
      eventSource.close();
      eventSource = null;
    }
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
  }

  // Handle AppState: pause stream when backgrounded, reconnect on active
  const appStateSub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
    if (nextState === "active" && !isClosed) {
      if (!eventSource) connect();
    } else if (nextState === "background" || nextState === "inactive") {
      disconnect();
      opts.onState?.(false);
    }
  });

  connect();

  return () => {
    isClosed = true;
    appStateSub.remove();
    disconnect();
    opts.onState?.(false);
  };
}

// ---------------------------------------------------------
// Realistic Mock Database for Bhubaneswar Zones & Bookings
// ---------------------------------------------------------

let mockReservations: ReservationOut[] = [
  {
    id: "res-demo-1",
    reference: "PS-DEMO00001",
    kind: "parking",
    bay_id: "bay-101",
    status: "confirmed",
    start: new Date(Date.now() + 15 * 60000).toISOString(),
    end: new Date(Date.now() + 75 * 60000).toISOString(),
    vehicle_category: "car",
    business_id: null,
    delivery_info: null,
    created_at: new Date(Date.now() - 3600000).toISOString(),
    updated_at: new Date(Date.now() - 3600000).toISOString(),
    checked_in_at: null,
    started_at: null,
    completed_at: null,
    cancelled_at: null,
  },
];

const MOCK_ZONES_BASE: NearbyZoneOut[] = [
  {
    zone: {
      id: "zone-1-janpath",
      city_id: "city-bhubaneswar",
      name: "Janpath Commercial Hub",
      kind: "parking",
      centroid: { lat: 20.2708, lon: 85.8436 },
      operating_schedule: {
        all: [
          ["06:00", "23:00"],
        ],
      },
      crowd_thresholds_configured: true,
      reservations_enabled: true,
      capacity: 40,
      is_active: true,
    },
    distance_m: 350,
    available_bays: 14,
    occupied_bays: 26,
    unknown_bays: 0,
    data_state: "live",
    observed_at: new Date().toISOString(),
    provenance: "simulated",
  },
  {
    zone: {
      id: "zone-2-saheed-nagar",
      city_id: "city-bhubaneswar",
      name: "Saheed Nagar Market Zone",
      kind: "mixed",
      centroid: { lat: 20.2922, lon: 85.8504 },
      operating_schedule: {
        all: [
          ["08:00", "22:00"],
        ],
      },
      crowd_thresholds_configured: true,
      reservations_enabled: true,
      capacity: 30,
      is_active: true,
    },
    distance_m: 820,
    available_bays: 6,
    occupied_bays: 24,
    unknown_bays: 0,
    data_state: "live",
    observed_at: new Date().toISOString(),
    provenance: "simulated",
  },
  {
    zone: {
      id: "zone-3-patia-silicon",
      city_id: "city-bhubaneswar",
      name: "Patia Silicon Tech Corridor",
      kind: "parking",
      centroid: { lat: 20.3541, lon: 85.8172 },
      operating_schedule: {
        all: [
          ["00:00", "23:59"],
        ],
      },
      crowd_thresholds_configured: true,
      reservations_enabled: true,
      capacity: 50,
      is_active: true,
    },
    distance_m: 1450,
    available_bays: 28,
    occupied_bays: 22,
    unknown_bays: 0,
    data_state: "live",
    observed_at: new Date().toISOString(),
    provenance: "simulated",
  },
  {
    zone: {
      id: "zone-4-old-town",
      city_id: "city-bhubaneswar",
      name: "Old Town Heritage Area",
      kind: "parking",
      centroid: { lat: 20.2405, lon: 85.834 },
      operating_schedule: {
        all: [
          ["06:00", "21:00"],
        ],
      },
      crowd_thresholds_configured: false,
      reservations_enabled: false,
      capacity: 25,
      is_active: true,
    },
    distance_m: 2100,
    available_bays: null, // Data truth test: null available bays
    occupied_bays: null,
    unknown_bays: 25,
    data_state: "stale", // Stale data state
    observed_at: new Date(Date.now() - 400000).toISOString(),
    provenance: "simulated",
  },
];

/** Fresh copy per request so observed_at never looks frozen; the stale zone stays 400 s old. */
function freshZones(): NearbyZoneOut[] {
  const now = Date.now();
  return MOCK_ZONES_BASE.map((z) => ({
    ...z,
    observed_at: z.data_state === "stale" ? new Date(now - 400000).toISOString() : new Date(now).toISOString(),
  }));
}

// ---------------------------------------------------------
// Loading-zone mocks (Day 2). Half-open [start, end) everywhere.
// ---------------------------------------------------------

const LOADING_ZONES_BASE: ZoneOut[] = [
  {
    id: "lz-1-old-market",
    city_id: "city-bhubaneswar",
    name: "Unit-1 Market Loading Bay",
    kind: "loading",
    centroid: { lat: 20.2698, lon: 85.8407 },
    operating_schedule: { all: [["06:00", "11:00"], ["15:00", "21:00"]] },
    crowd_thresholds_configured: true,
    reservations_enabled: true,
    capacity: 3,
    is_active: true,
  },
  {
    id: "lz-2-saheed-nagar",
    city_id: "city-bhubaneswar",
    name: "Saheed Nagar Delivery Dock",
    kind: "mixed",
    centroid: { lat: 20.2935, lon: 85.8512 },
    operating_schedule: { all: [["08:00", "22:00"]] },
    crowd_thresholds_configured: true,
    reservations_enabled: true,
    capacity: 3,
    is_active: true,
  },
];

function buildMockBays(zoneId: string, cats: VehicleCategory[]): BayOut[] {
  return [1, 2, 3].map((n) => ({
    id: `bay-${zoneId}-L${n}`,
    facility_id: `fac-${zoneId}-1`,
    code: `L${n}`,
    bay_type: "loading" as const,
    location: { lat: 20.27 + n * 0.0001, lon: 85.84 + n * 0.0001 },
    permitted_vehicle_categories: cats,
    restrictions: null,
    out_of_service: n === 3,
  }));
}

function overlapHalfOpen(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return new Date(aStart).getTime() < new Date(bEnd).getTime() && new Date(aEnd).getTime() > new Date(bStart).getTime();
}

const BLOCKING: ReservationStatus[] = ["pending", "confirmed", "checked_in", "in_progress"];

function loadingOverlap(bayId: string, start: string, end: string, ignoreId?: string): boolean {
  return mockLoadingReservations.some(
    (r) => r.bay_id === bayId && r.id !== ignoreId && BLOCKING.includes(r.status) && overlapHalfOpen(r.start, r.end, start, end)
  );
}

function mockLoadingSeed(): ReservationOut[] {
  const t = new Date();
  t.setMinutes(0, 0, 0);
  const at = (h: number) => new Date(t.getTime() + h * 3600000).toISOString();
  const mk = (id: string, bay: string, status: ReservationStatus, s: number, e: number): ReservationOut => ({
    id,
    reference: `LD-${id.toUpperCase()}`,
    kind: "loading",
    bay_id: bay,
    status,
    start: at(s),
    end: at(e),
    vehicle_category: "van",
    business_id: "biz-demo",
    delivery_info: { description: "Grocery restock", goods_type: "perishables", expected_arrival: at(s) },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    checked_in_at: null,
    started_at: null,
    completed_at: null,
    cancelled_at: null,
  });
  return [
    mk("d1", "bay-lz-1-old-market-L1", "confirmed", 1, 2),
    mk("d2", "bay-lz-1-old-market-L2", "checked_in", 0, 1),
  ];
}

const mockLoadingReservations: ReservationOut[] = mockLoadingSeed();

function buildMockSlots(zoneId: string, query: RequestInitOptions["query"]): SlotOut[] {
  const from = query?.from ? new Date(String(query.from)) : new Date();
  const horizonMs = 8 * 3600000;
  const stepMs = 30 * 60000;
  const first = Math.ceil(from.getTime() / stepMs) * stepMs;
  const out: SlotOut[] = [];
  for (const bay of buildMockBays(zoneId, ["van", "truck"]).filter((b) => !b.out_of_service)) {
    for (let t = first; t < first + horizonMs; t += stepMs) {
      const s = new Date(t).toISOString();
      const e = new Date(t + stepMs).toISOString();
      if (!loadingOverlap(bay.id, s, e)) out.push({ bay_id: bay.id, start: s, end: e });
    }
  }
  return out;
}

function createMockLoadingReservation(b: LoadingReservationCreate): ReservationOut {
  const bays = buildMockBays(b.zone_id, ["van", "truck"]).filter((x) => !x.out_of_service && x.permitted_vehicle_categories.includes(b.vehicle_category));
  const candidates = b.bay_id ? bays.filter((x) => x.id === b.bay_id) : bays;
  const bay = candidates.find((x) => !loadingOverlap(x.id, b.start, b.end));
  if (!bay) {
    throw new ApiError(409, "BOOKING_OVERLAP", "Booking conflicts with an existing reservation for this slot.", { zone_id: b.zone_id });
  }
  const now = new Date().toISOString();
  const res: ReservationOut = {
    id: `lres-${Date.now()}`,
    reference: `LD-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
    kind: "loading",
    bay_id: bay.id,
    status: "confirmed",
    start: b.start,
    end: b.end,
    vehicle_category: b.vehicle_category,
    business_id: "biz-demo",
    delivery_info: b.delivery_info,
    created_at: now,
    updated_at: now,
    checked_in_at: null,
    started_at: null,
    completed_at: null,
    cancelled_at: null,
  };
  mockLoadingReservations.unshift(res);
  return res;
}

async function handleMockRequest<T>(path: string, options: RequestInitOptions): Promise<T> {
  // Simulate quick local network latency
  await new Promise((r) => setTimeout(r, 120));
  const mockZonesData = freshZones();

  // 1. Auth routes
  if (path === "/auth/login") {
    const pair: TokenPair = {
      access_token: `mock_jwt_driver_${Date.now()}`,
      refresh_token: `mock_ref_driver_${Date.now()}`,
      token_type: "bearer",
      expires_in: 900,
    };
    setAccessToken(pair.access_token, pair.expires_in);
    await SessionStore.save(pair.refresh_token);
    return pair as unknown as T;
  }

  if (path === "/auth/register") {
    const userOut: UserOut = {
      id: "user-driver-1",
      email: "driver@parksmart.demo",
      full_name: "Demo Driver",
      phone: "+91 98765 43210",
      status: "approved",
      roles: ["driver"],
      created_at: new Date().toISOString(),
    };
    return userOut as unknown as T;
  }

  if (path === "/auth/refresh") {
    const pair: TokenPair = {
      access_token: `mock_jwt_refreshed_${Date.now()}`,
      refresh_token: `mock_ref_refreshed_${Date.now()}`,
      token_type: "bearer",
      expires_in: 900,
    };
    setAccessToken(pair.access_token, pair.expires_in);
    await SessionStore.save(pair.refresh_token);
    return pair as unknown as T;
  }

  if (path === "/auth/logout") {
    inMemoryAccessToken = null;
    inMemoryAccessExpiry = null;
    await SessionStore.clear();
    return undefined as unknown as T;
  }

  if (path === "/users/me") {
    const userOut: UserOut = {
      id: "user-driver-1",
      email: "driver@parksmart.demo",
      full_name: "Demo Driver",
      phone: "+91 98765 43210",
      status: "approved",
      roles: ["driver"],
      created_at: new Date(Date.now() - 86400000).toISOString(),
    };
    return userOut as unknown as T;
  }

  // 2. Nearby zones
  if (path === "/zones/nearby") {
    return mockZonesData as unknown as T;
  }

  // 3. Zone details: /zones/{id}
  if (path.startsWith("/zones/") && path !== "/zones/nearby" && !path.includes("/live") && !path.includes("/facilities") && !path.includes("/bays")) {
    const zoneId = path.split("/")[2];
    const match = mockZonesData.find((z) => z.zone.id === zoneId) || mockZonesData[0]!;
    return match.zone as unknown as T;
  }

  // 4. Zone live summary: /zones/{id}/live
  if (path.includes("/zones/") && path.endsWith("/live")) {
    const parts = path.split("/");
    const zoneId = parts[2];
    const match = mockZonesData.find((z) => z.zone.id === zoneId) || mockZonesData[0]!;
    const liveOut: ZoneLiveOut = {
      zone_id: match.zone.id,
      available_bays: match.available_bays,
      occupied_bays: match.occupied_bays,
      unknown_bays: match.unknown_bays,
      data_state: match.data_state,
      observed_at: match.observed_at,
      provenance: match.provenance,
    };
    return liveOut as unknown as T;
  }

  // 5. Zone facilities: /zones/{id}/facilities
  if (path.includes("/zones/") && path.endsWith("/facilities")) {
    const parts = path.split("/");
    const zoneId = parts[2] || "zone-1-janpath";
    const fac: FacilityOut[] = [
      {
        id: `fac-${zoneId}-1`,
        zone_id: zoneId,
        name: "Main Ground Facility",
        kind: "facility",
        location: { lat: 20.2712, lon: 85.844 },
        supports_reservation: true,
        address: "Near Platform 1 Exit, Janpath",
        fee: {
          rate_per_hour: 20.0,
          currency: "INR",
          bay_type: "regular",
        },
      },
    ];
    return fac as unknown as T;
  }

  // 5b. Zone bays: /zones/{id}/bays (permitted categories come from the server payload)
  if (path.startsWith("/zones/") && path.endsWith("/bays")) {
    const zoneId = path.split("/")[2] || "";
    const zk = mockZonesData.find((z) => z.zone.id === zoneId)?.zone.kind ?? "parking";
    const cats: VehicleCategory[] = zk === "parking" ? ["car", "two_wheeler"] : zk === "mixed" ? ["car", "two_wheeler", "van"] : ["van", "truck"];
    return buildMockBays(zoneId, cats) as unknown as T;
  }

  // 6. Crowd info: /crowd/zones/{id}/current
  if (path.startsWith("/crowd/zones/") && path.endsWith("/current")) {
    const parts = path.split("/");
    const zoneId = parts[3] || "zone-1-janpath";
    const crowdOut: CrowdCurrentOut = {
      zone_id: zoneId,
      level: "moderate",
      occupancy_pct: 65.0,
      vehicles: 26,
      pedestrians: 42,
      observed_at: new Date().toISOString(),
      data_state: "live",
      provenance: "simulated",
    };
    return crowdOut as unknown as T;
  }

  // 7. Availability estimate: /availability/estimate
  if (path === "/availability/estimate") {
    const reqBody = options.body as any;
    const isStale = reqBody?.zone_id === "zone-4-old-town";
    const availOut: AvailabilityOut = {
      zone_id: reqBody?.zone_id || "zone-1-janpath",
      status: isStale ? "unavailable" : "ok",
      reason: isStale ? "Insufficient real-time observations in window" : null,
      probability: isStale ? null : 0.78, // Never 0 when unavailable
      expected_available: isStale ? null : 11.2,
      expected_occupancy_pct: isStale ? null : 72.0,
      crowd_level: isStale ? "unknown" : "moderate",
      requested_arrival_time: reqBody?.arrival_time || new Date().toISOString(),
      estimated_arrival_time: reqBody?.arrival_time || new Date().toISOString(),
      generated_at: new Date().toISOString(),
      data_freshness_s: isStale ? 420 : 18,
      data_state: isStale ? "stale" : "live",
      reliability: isStale ? "unavailable" : "medium",
      uncertainty: isStale ? null : { lower: 8, upper: 15 },
      method: "nowcast_binomial_mc",
      n_simulations: 2000,
      provenance: "forecast",
    };
    return availOut as unknown as T;
  }

  // 8. Recommendations: /recommendations
  if (path === "/recommendations") {
    const recOut: RecommendationOut = {
      origin: { lat: 20.2961, lon: 85.8245 },
      arrival_time: new Date().toISOString(),
      items: [
        {
          zone: mockZonesData[0]!.zone,
          rank: 1,
          probability: 0.85,
          distance_m: 350,
          travel_time_s: 240,
          score: 0.85,
          reasons: ["High availability probability (85%)", "350 m away (~4 mins drive)", "Moderate crowd level"],
        },
        {
          zone: mockZonesData[2]!.zone,
          rank: 2,
          probability: 0.78,
          distance_m: 1450,
          travel_time_s: 480,
          score: 0.78,
          reasons: ["28 available bays free right now", "1.45 km away", "Low crowd density"],
        },
        {
          zone: mockZonesData[1]!.zone,
          rank: 3,
          probability: 0.52,
          distance_m: 820,
          travel_time_s: 360,
          score: 0.52,
          reasons: ["Only 6 bays remaining", "High evening market traffic"],
        },
      ],
      best_windows: [
        {
          start: new Date(Date.now() + 30 * 60000).toISOString(),
          end: new Date(Date.now() + 90 * 60000).toISOString(),
          probability: 0.88,
          crowd_level: "low",
        },
        {
          start: new Date(Date.now() + 120 * 60000).toISOString(),
          end: new Date(Date.now() + 180 * 60000).toISOString(),
          probability: 0.75,
          crowd_level: "moderate",
        },
      ],
      status: "ok",
    };
    return recOut as unknown as T;
  }

  // 9. Parking reservations: /parking-reservations
  if (path === "/parking-reservations") {
    if (options.method === "POST") {
      const createBody = options.body as ParkingReservationCreate;

      // Trigger 409 overlap simulation if booking Jan 1 2035 or specific overlap condition
      if (createBody.start.includes("2035-01-01")) {
        throw new ApiError(409, "BOOKING_OVERLAP", "Booking conflicts with an existing reservation for this slot.", {
          bay_id: "bay-101",
        });
      }

      const newRes: ReservationOut = {
        id: `res-${Date.now()}`,
        reference: `PS-${Math.random().toString(36).substring(2, 12).toUpperCase()}`,
        kind: "parking",
        bay_id: "bay-101",
        status: "confirmed",
        start: createBody.start,
        end: createBody.end,
        vehicle_category: createBody.vehicle_category,
        business_id: null,
        delivery_info: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        checked_in_at: null,
        started_at: null,
        completed_at: null,
        cancelled_at: null,
      };
      mockReservations.unshift(newRes);
      return newRes as unknown as T;
    }

    return {
      items: mockReservations,
      total: mockReservations.length,
      limit: 20,
      offset: 0,
    } as unknown as T;
  }

  // 10. Status updates on reservations
  if (path.startsWith("/parking-reservations/") && path.endsWith("/status")) {
    const parts = path.split("/");
    const resId = parts[2];
    const body = options.body as { to_status: ReservationStatus; reason?: string };
    const target = mockReservations.find((r) => r.id === resId);

    if (!target) {
      throw new ApiError(404, "NOT_FOUND", "Reservation not found");
    }

    target.status = body.to_status;
    target.updated_at = new Date().toISOString();
    if (body.to_status === "checked_in") target.checked_in_at = new Date().toISOString();
    if (body.to_status === "in_progress") target.started_at = new Date().toISOString();
    if (body.to_status === "completed") target.completed_at = new Date().toISOString();
    if (body.to_status === "cancelled") target.cancelled_at = new Date().toISOString();

    return target as unknown as T;
  }

  // 11. Reschedule reservation
  if (path.startsWith("/parking-reservations/") && path.endsWith("/schedule")) {
    const parts = path.split("/");
    const resId = parts[2];
    const body = options.body as { start: string; end: string };
    const target = mockReservations.find((r) => r.id === resId);

    if (!target) {
      throw new ApiError(404, "NOT_FOUND", "Reservation not found");
    }

    target.start = body.start;
    target.end = body.end;
    target.updated_at = new Date().toISOString();
    return target as unknown as T;
  }

  // 12. Loading zones (Day 2)
  if (path === "/loading/zones") {
    return LOADING_ZONES_BASE as unknown as T;
  }
  if (path.startsWith("/loading/zones/") && path.endsWith("/bays")) {
    return buildMockBays(path.split("/")[3] || "", ["van", "truck"]) as unknown as T;
  }
  if (path.startsWith("/loading/zones/") && path.endsWith("/slots")) {
    return buildMockSlots(path.split("/")[3] || "", options.query) as unknown as T;
  }
  if (path === "/loading/reservations") {
    if (options.method === "POST") {
      return createMockLoadingReservation(options.body as LoadingReservationCreate) as unknown as T;
    }
    return { items: mockLoadingReservations, total: mockLoadingReservations.length, limit: 50, offset: 0 } as unknown as T;
  }
  if (path.startsWith("/loading/reservations/") && path.endsWith("/status")) {
    const target = mockLoadingReservations.find((r) => r.id === path.split("/")[3]);
    if (!target) throw new ApiError(404, "NOT_FOUND", "Reservation not found");
    const to = (options.body as { to_status: ReservationStatus }).to_status;
    const nowIso = new Date().toISOString();
    target.status = to;
    target.updated_at = nowIso;
    if (to === "checked_in") target.checked_in_at = nowIso;
    if (to === "in_progress") target.started_at = nowIso;
    if (to === "completed") target.completed_at = nowIso;
    if (to === "cancelled") target.cancelled_at = nowIso;
    return target as unknown as T;
  }
  if (path.startsWith("/loading/reservations/") && path.endsWith("/schedule")) {
    const target = mockLoadingReservations.find((r) => r.id === path.split("/")[3]);
    if (!target) throw new ApiError(404, "NOT_FOUND", "Reservation not found");
    const b = options.body as { start: string; end: string };
    if (loadingOverlap(target.bay_id, b.start, b.end, target.id)) {
      throw new ApiError(409, "BOOKING_OVERLAP", "Booking conflicts with an existing reservation for this slot.");
    }
    target.start = b.start;
    target.end = b.end;
    target.updated_at = new Date().toISOString();
    return target as unknown as T;
  }

  throw new ApiError(404, "NOT_FOUND", `Endpoint ${path} not found in mock router`);
}
