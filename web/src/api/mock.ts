// Mock API implementation for local development and demonstration
import type {
  UserOut,
  ZoneOut,
  ZoneLiveOut,
  BayWithStatus,
  CrowdCurrentOut,
  TokenPair,
  Page,
  Role,
  CameraOut,
  CameraCreated,
  MappingOut,
  DeviceHealthOut,
  MaintenanceEventOut,
  SeriesOut,
  SeriesPoint,
  PeakHoursOut,
  HourStat,
  WeekdayStat,
  ForecastOut,
  ForecastPoint,
  AvailabilityRequest,
  AvailabilityOut,
  ModelVersionOut,
  NotificationOut,
  BayStatusOut,
  ReportTable,
} from "./types";

export interface MockRequestContext {
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
}

export type MockRouteHandler = (
  ctx: MockRequestContext
) => unknown | Promise<unknown>;

interface RegisteredRoute {
  method: string;
  pattern: string;
  handler: MockRouteHandler;
}

const registeredRoutes: RegisteredRoute[] = [];

export function registerMockRoute(
  method: string,
  pathPattern: string,
  handler: MockRouteHandler
): void {
  registeredRoutes.push({
    method: method.toUpperCase(),
    pattern: pathPattern,
    handler,
  });
}

function matchPathPattern(
  pattern: string,
  cleanPath: string
): { matched: boolean; params: Record<string, string> } {
  const patternParts = pattern.split("/").filter(Boolean);
  const pathParts = cleanPath.split("/").filter(Boolean);

  if (patternParts.length !== pathParts.length) {
    return { matched: false, params: {} };
  }

  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i++) {
    const pPart = patternParts[i];
    const aPart = pathParts[i];
    if (!pPart || !aPart) return { matched: false, params: {} };
    if (pPart.startsWith(":")) {
      params[pPart.slice(1)] = decodeURIComponent(aPart);
    } else if (pPart !== aPart) {
      return { matched: false, params: {} };
    }
  }

  return { matched: true, params };
}

export const MOCK_USERS: Record<string, UserOut> = {
  "municipal@parksmart.local": {
    id: "11111111-1111-4111-8111-111111111111",
    email: "municipal@parksmart.local",
    full_name: "Municipal Admin",
    phone: "+91 9876543210",
    status: "approved",
    roles: ["municipal_admin"],
    created_at: "2026-01-01T00:00:00Z",
  },
  "field@parksmart.local": {
    id: "22222222-2222-4222-8222-222222222222",
    email: "field@parksmart.local",
    full_name: "Field Operator",
    phone: "+91 9876543211",
    status: "approved",
    roles: ["field_operator"],
    created_at: "2026-01-01T00:00:00Z",
  },
  "business@parksmart.local": {
    id: "33333333-3333-4333-8333-333333333333",
    email: "business@parksmart.local",
    full_name: "Demo Traders Operator",
    phone: "+91 9876543212",
    status: "approved",
    roles: ["business_operator"],
    created_at: "2026-01-01T00:00:00Z",
  },
};

export const MOCK_ZONES: ZoneOut[] = [
  {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    city_id: "00000000-0000-4000-8000-000000000001",
    name: "DEMO Master Canteen Parking",
    kind: "parking",
    centroid: { lat: 20.2644, lon: 85.8398 },
    operating_schedule: null,
    crowd_thresholds_configured: true,
    reservations_enabled: true,
    capacity: 10,
    is_active: true,
  },
  {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    city_id: "00000000-0000-4000-8000-000000000001",
    name: "DEMO Saheed Nagar Mixed",
    kind: "mixed",
    centroid: { lat: 20.2885, lon: 85.8452 },
    operating_schedule: null,
    crowd_thresholds_configured: true,
    reservations_enabled: true,
    capacity: 15,
    is_active: true,
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    city_id: "00000000-0000-4000-8000-000000000001",
    name: "DEMO Janpath Loading Hub",
    kind: "loading",
    centroid: { lat: 20.278, lon: 85.843 },
    operating_schedule: null,
    crowd_thresholds_configured: false,
    reservations_enabled: false,
    capacity: 6,
    is_active: true,
  },
  {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    city_id: "00000000-0000-4000-8000-000000000001",
    name: "DEMO Rasulgarh Industrial",
    kind: "mixed",
    centroid: { lat: 20.3015, lon: 85.8601 },
    operating_schedule: null,
    crowd_thresholds_configured: true,
    reservations_enabled: false,
    capacity: 8,
    is_active: true,
  },
];

export const MOCK_LIVE: Record<string, ZoneLiveOut> = {
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa": {
    zone_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    available_bays: 4,
    occupied_bays: 6,
    unknown_bays: 0,
    data_state: "live",
    observed_at: new Date().toISOString(),
    provenance: "simulated",
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb": {
    zone_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    available_bays: null,
    occupied_bays: null,
    unknown_bays: 15,
    data_state: "stale",
    observed_at: new Date(Date.now() - 300000).toISOString(),
    provenance: "simulated",
  },
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc": {
    zone_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    available_bays: 2,
    occupied_bays: 4,
    unknown_bays: 0,
    data_state: "live",
    observed_at: new Date().toISOString(),
    provenance: "simulated",
  },
  "dddddddd-dddd-4ddd-8ddd-dddddddddddd": {
    zone_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    available_bays: null,
    occupied_bays: null,
    unknown_bays: 8,
    data_state: "unavailable",
    observed_at: new Date(Date.now() - 3600000).toISOString(),
    provenance: "simulated",
  },
};

export const MOCK_CROWD: Record<string, CrowdCurrentOut> = {
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa": {
    zone_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    level: "high",
    occupancy_pct: 60,
    vehicles: 12,
    pedestrians: 25,
    observed_at: new Date().toISOString(),
    data_state: "live",
    provenance: "simulated",
  },
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb": {
    zone_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    level: "moderate",
    occupancy_pct: null,
    vehicles: null,
    pedestrians: null,
    observed_at: new Date(Date.now() - 300000).toISOString(),
    data_state: "stale",
    provenance: "simulated",
  },
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc": {
    zone_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    level: "unknown",
    occupancy_pct: 67,
    vehicles: 4,
    pedestrians: 8,
    observed_at: new Date().toISOString(),
    data_state: "live",
    provenance: "simulated",
  },
  "dddddddd-dddd-4ddd-8ddd-dddddddddddd": {
    zone_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    level: "unknown",
    occupancy_pct: null,
    vehicles: null,
    pedestrians: null,
    observed_at: null,
    data_state: "unavailable",
    provenance: "simulated",
  },
};

export const MOCK_BAYS: Record<string, BayWithStatus[]> = {
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa": [
    {
      bay: {
        id: "a0000001-0000-4000-8000-000000000001",
        facility_id: "f0000001-0000-4000-8000-000000000001",
        code: "A01",
        bay_type: "regular",
        location: { lat: 20.2645, lon: 85.8397 },
        permitted_vehicle_categories: ["car"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "a0000001-0000-4000-8000-000000000001",
        occupancy: "occupied",
        reserved: false,
        observed_at: new Date().toISOString(),
        data_state: "live",
        provenance: "simulated",
      },
    },
    {
      bay: {
        id: "a0000002-0000-4000-8000-000000000002",
        facility_id: "f0000001-0000-4000-8000-000000000001",
        code: "A02",
        bay_type: "regular",
        location: { lat: 20.2646, lon: 85.8398 },
        permitted_vehicle_categories: ["car"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "a0000002-0000-4000-8000-000000000002",
        occupancy: "free",
        reserved: false,
        observed_at: new Date().toISOString(),
        data_state: "live",
        provenance: "simulated",
      },
    },
    {
      bay: {
        id: "a0000003-0000-4000-8000-000000000003",
        facility_id: "f0000001-0000-4000-8000-000000000001",
        code: "A03",
        bay_type: "regular",
        location: { lat: 20.2647, lon: 85.8399 },
        permitted_vehicle_categories: ["two_wheeler", "car"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "a0000003-0000-4000-8000-000000000003",
        occupancy: "free",
        reserved: true,
        observed_at: new Date().toISOString(),
        data_state: "live",
        provenance: "simulated",
      },
    },
  ],
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb": [
    {
      bay: {
        id: "b0000001-0000-4000-8000-000000000001",
        facility_id: "f0000002-0000-4000-8000-000000000001",
        code: "B01",
        bay_type: "regular",
        location: { lat: 20.2886, lon: 85.8453 },
        permitted_vehicle_categories: ["car"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "b0000001-0000-4000-8000-000000000001",
        occupancy: "unknown",
        reserved: false,
        observed_at: new Date(Date.now() - 300000).toISOString(),
        data_state: "stale",
        provenance: "simulated",
      },
    },
    {
      bay: {
        id: "b0000002-0000-4000-8000-000000000002",
        facility_id: "f0000002-0000-4000-8000-000000000001",
        code: "B02",
        bay_type: "loading",
        location: { lat: 20.2887, lon: 85.8454 },
        permitted_vehicle_categories: ["truck", "van"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "b0000002-0000-4000-8000-000000000002",
        occupancy: "unknown",
        reserved: true,
        observed_at: new Date(Date.now() - 300000).toISOString(),
        data_state: "stale",
        provenance: "simulated",
      },
    },
  ],
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc": [
    {
      bay: {
        id: "c0000001-0000-4000-8000-000000000001",
        facility_id: "f0000003-0000-4000-8000-000000000002",
        code: "L01",
        bay_type: "loading",
        location: { lat: 20.2781, lon: 85.8431 },
        permitted_vehicle_categories: ["truck", "van"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "c0000001-0000-4000-8000-000000000001",
        occupancy: "occupied",
        reserved: false,
        observed_at: new Date().toISOString(),
        data_state: "live",
        provenance: "simulated",
      },
    },
    {
      bay: {
        id: "c0000002-0000-4000-8000-000000000002",
        facility_id: "f0000003-0000-4000-8000-000000000002",
        code: "L02",
        bay_type: "loading",
        location: { lat: 20.2782, lon: 85.8432 },
        permitted_vehicle_categories: ["truck", "van"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "c0000002-0000-4000-8000-000000000002",
        occupancy: "free",
        reserved: false,
        observed_at: new Date().toISOString(),
        data_state: "live",
        provenance: "simulated",
      },
    },
  ],
  "dddddddd-dddd-4ddd-8ddd-dddddddddddd": [
    {
      bay: {
        id: "d0000001-0000-4000-8000-000000000001",
        facility_id: "f0000004-0000-4000-8000-000000000003",
        code: "R01",
        bay_type: "regular",
        location: { lat: 20.3016, lon: 85.8602 },
        permitted_vehicle_categories: ["car"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "d0000001-0000-4000-8000-000000000001",
        occupancy: "unknown",
        reserved: false,
        observed_at: null,
        data_state: "unavailable",
        provenance: "simulated",
      },
    },
    {
      bay: {
        id: "d0000002-0000-4000-8000-000000000002",
        facility_id: "f0000004-0000-4000-8000-000000000003",
        code: "R02",
        bay_type: "loading",
        location: { lat: 20.3017, lon: 85.8603 },
        permitted_vehicle_categories: ["truck", "van"],
        restrictions: null,
        out_of_service: false,
      },
      status: {
        bay_id: "d0000002-0000-4000-8000-000000000002",
        occupancy: "unknown",
        reserved: false,
        observed_at: null,
        data_state: "unavailable",
        provenance: "simulated",
      },
    },
  ],
};

// Part B Mock State: Cameras, Mappings, Health, Maintenance
export const MOCK_CAMERAS: CameraOut[] = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    zone_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    name: "CAM-MC-01 (Master Canteen East)",
    status: "online",
    last_seen_at: new Date().toISOString(),
    config: { interval_s: 10, conf_threshold: 0.5, area_m2: 120 },
    is_active: true,
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    zone_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    name: "CAM-SN-01 (Saheed Nagar North)",
    status: "offline",
    last_seen_at: new Date(Date.now() - 300000).toISOString(),
    config: { interval_s: 10, conf_threshold: 0.55, area_m2: 150 },
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000003",
    zone_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    name: "CAM-RG-01 (Rasulgarh Industrial)",
    status: "maintenance",
    last_seen_at: new Date(Date.now() - 3600000).toISOString(),
    config: { interval_s: 15, conf_threshold: 0.45, area_m2: 200 },
    is_active: true,
  },
];

export const MOCK_MAPPINGS: Record<string, MappingOut[]> = {
  "10000000-0000-4000-8000-000000000001": [
    {
      id: "map-001",
      camera_id: "10000000-0000-4000-8000-000000000001",
      bay_id: "a0000001-0000-4000-8000-000000000001",
      roi_polygon: [
        [100, 100],
        [200, 100],
        [200, 200],
        [100, 200],
      ],
    },
    {
      id: "map-002",
      camera_id: "10000000-0000-4000-8000-000000000001",
      bay_id: "a0000002-0000-4000-8000-000000000002",
      roi_polygon: [
        [210, 100],
        [310, 100],
        [310, 200],
        [210, 200],
      ],
    },
  ],
};

export const MOCK_HEALTH: Record<string, DeviceHealthOut[]> = {
  "10000000-0000-4000-8000-000000000001": Array.from({ length: 10 }, (_, i) => ({
    camera_id: "10000000-0000-4000-8000-000000000001",
    state: "online",
    observed_at: new Date(Date.now() - i * 60000).toISOString(),
    detail: { fps: 15, errors: [], model_version: "yolo26n", uptime_s: 3600 + i * 60 },
  })),
  "20000000-0000-4000-8000-000000000002": [
    {
      camera_id: "20000000-0000-4000-8000-000000000002",
      state: "offline",
      observed_at: new Date(Date.now() - 300000).toISOString(),
      detail: { fps: 0, errors: ["Connection timeout"], model_version: "yolo26n", uptime_s: 0 },
    },
  ],
};

export const MOCK_MAINTENANCE: MaintenanceEventOut[] = [
  {
    id: "maint-001",
    camera_id: "30000000-0000-4000-8000-000000000003",
    zone_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    kind: "camera_down",
    description: "Camera feed frozen and lens obstructed",
    opened_by: null, // "opened by system"
    resolved_by: null,
    opened_at: new Date(Date.now() - 3600000).toISOString(),
    resolved_at: null,
  },
  {
    id: "maint-002",
    camera_id: "20000000-0000-4000-8000-000000000002",
    zone_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    kind: "stale_data",
    description: "Edge telemetry watchdog alert: heartbeat missed",
    opened_by: null,
    resolved_by: "22222222-2222-4222-8222-222222222222",
    opened_at: new Date(Date.now() - 7200000).toISOString(),
    resolved_at: new Date(Date.now() - 300000).toISOString(),
  },
];

export const MOCK_NOTIFICATIONS: NotificationOut[] = [
  {
    id: "notif-001",
    kind: "camera_offline",
    title: "Camera CAM-RG-01 offline",
    body: "Camera at DEMO Rasulgarh Industrial missed consecutive heartbeats. Data state set to unavailable.",
    payload: {
      camera_id: "30000000-0000-4000-8000-000000000003",
      zone_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    },
    read_at: null,
    created_at: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    id: "notif-002",
    kind: "crowd_threshold",
    title: "High crowd level at Market Complex",
    body: "Zone occupancy reached 85% with 88 pedestrian count in area.",
    payload: {
      zone_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      level: "high",
    },
    read_at: null,
    created_at: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: "notif-003",
    kind: "maintenance_open",
    title: "Maintenance ticket opened",
    body: "Telemetry watchdog triggered repair ticket for CAM-SN-01.",
    payload: {
      maintenance_id: "maint-002",
      zone_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    },
    read_at: new Date(Date.now() - 600000).toISOString(),
    created_at: new Date(Date.now() - 7200000).toISOString(),
  },
];

export const MOCK_MODELS: ModelVersionOut[] = [
  {
    id: "mod-001",
    name: "YOLO26-ARIMA-Hybrid",
    version: "2.1.0",
    target: "occupancy_pct",
    kind: "arima_ensemble",
    trained_on: "simulated",
    trained_at: "2026-11-20T10:00:00Z",
    status: "active",
    metrics: { mae: 3.4, rmse: 4.8, mape: 7.2, coverage: 0.94 },
    params: { p: 2, d: 1, q: 2 },
  },
  {
    id: "mod-002",
    name: "Seasonal-Naive-Baseline",
    version: "1.0.0",
    target: "occupancy_pct",
    kind: "seasonal_naive",
    trained_on: "none",
    trained_at: null,
    status: "candidate",
    metrics: { mae: 6.8, rmse: 8.5, mape: 14.1, coverage: 0.88 },
    params: { season_hours: 168 },
  },
  {
    id: "mod-003",
    name: "Pedestrian-Flow-LSTM",
    version: "0.9.4",
    target: "pedestrian_count",
    kind: "lstm",
    trained_on: "mixed",
    trained_at: "2026-11-15T08:00:00Z",
    status: "retired",
    metrics: { mae: 12.1, rmse: 18.3, mape: 11.5, coverage: 0.9 },
    params: { lookback_h: 48 },
  },
];

let currentMockUser: UserOut | null = null;

export function setMockUser(user: UserOut | null) {
  currentMockUser = user;
}

export function getMockUser(): UserOut | null {
  return currentMockUser;
}

export async function handleMockRequest<T>(
  path: string,
  init?: {
    method?: string;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined | null>;
  }
): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();

  const [cleanPath, queryString] = path.split("?");
  const query: Record<string, string> = {};
  if (queryString) {
    const sp = new URLSearchParams(queryString);
    sp.forEach((v, k) => {
      query[k] = v;
    });
  }
  if (init?.query) {
    for (const [k, v] of Object.entries(init.query)) {
      if (v !== undefined && v !== null) {
        query[k] = String(v);
      }
    }
  }

  const safePath = cleanPath ?? "";

  // 1. Check registered custom mock routes (e.g. from Biswanath / loading routes)
  for (const route of registeredRoutes) {
    if (route.method === method) {
      const { matched, params } = matchPathPattern(route.pattern, safePath);
      if (matched) {
        return (await route.handler({
          params,
          query,
          body: init?.body,
        })) as T;
      }
    }
  }

  // 2. Built-in Auth Endpoints
  if (safePath === "/auth/login" && method === "POST") {
    const body = (init?.body ?? {}) as { email?: string; password?: string };
    const email = body.email?.toLowerCase().trim() ?? "";
    const user = MOCK_USERS[email];
    if (!user) {
      throw {
        status: 401,
        code: "AUTH_INVALID_CREDENTIALS",
        message: "Invalid email or password",
        details: null,
        requestId: "mock-req-001",
      };
    }
    currentMockUser = user;
    const tokens: TokenPair = {
      access_token: `mock-access-${user.id}`,
      refresh_token: `mock-refresh-${user.id}`,
      token_type: "bearer",
      expires_in: 900,
    };
    return tokens as T;
  }

  if (safePath === "/auth/refresh" && method === "POST") {
    if (!currentMockUser) {
      // Recover the user from the refresh token (format: "mock-refresh-<userId>")
      const body = (init?.body ?? {}) as { refresh_token?: string };
      const rt = body.refresh_token ?? "";
      const uid = rt.replace("mock-refresh-", "");
      const found = Object.values(MOCK_USERS).find((u) => u.id === uid) ?? null;
      if (!found) {
        throw {
          status: 401,
          code: "AUTH_REFRESH_INVALID",
          message: "Refresh token is invalid or expired",
          details: null,
          requestId: "mock-req-refresh",
        };
      }
      currentMockUser = found;
    }
    const tokens: TokenPair = {
      access_token: `mock-access-${currentMockUser.id}`,
      refresh_token: `mock-refresh-${currentMockUser.id}`,
      token_type: "bearer",
      expires_in: 900,
    };
    return tokens as T;
  }

  if (safePath === "/auth/logout" && method === "POST") {
    currentMockUser = null;
    return undefined as T;
  }

  if (safePath === "/auth/register" && method === "POST") {
    const body = (init?.body ?? {}) as {
      email: string;
      full_name: string;
      role?: string;
      business_name?: string;
    };
    const newUser: UserOut = {
      id: "99999999-9999-4999-8999-999999999999",
      email: body.email,
      full_name: body.full_name,
      phone: null,
      status: body.role === "business_operator" ? "pending" : "approved",
      roles: [(body.role as Role) ?? "driver"],
      created_at: new Date().toISOString(),
    };
    return newUser as T;
  }

  if (safePath === "/users/me" && method === "GET") {
    if (!currentMockUser) {
      throw {
        status: 401,
        code: "AUTH_REQUIRED",
        message: "Authentication required",
        details: null,
        requestId: "mock-req-002",
      };
    }
    return currentMockUser as T;
  }

  // 3. Municipal Zones Endpoints
  if (safePath === "/zones" && method === "GET") {
    const page: Page<ZoneOut> = {
      items: MOCK_ZONES,
      total: MOCK_ZONES.length,
      limit: 200,
      offset: 0,
    };
    return page as T;
  }

  const zoneLiveMatch = safePath.match(/^\/zones\/([^/]+)\/live$/);
  if (zoneLiveMatch && method === "GET") {
    const zoneId = zoneLiveMatch[1] ?? "";
    const live = MOCK_LIVE[zoneId];
    if (live) return live as T;
    return {
      zone_id: zoneId,
      available_bays: null,
      occupied_bays: null,
      unknown_bays: 0,
      data_state: "unknown",
      observed_at: null,
      provenance: "simulated",
    } as T;
  }

  const zoneBaysMatch = safePath.match(/^\/zones\/([^/]+)\/bays$/);
  if (zoneBaysMatch && method === "GET") {
    const zoneId = zoneBaysMatch[1] ?? "";
    return (MOCK_BAYS[zoneId] ?? []) as T;
  }

  const zoneMatch = safePath.match(/^\/zones\/([^/]+)$/);
  if (zoneMatch && method === "GET") {
    const zoneId = zoneMatch[1] ?? "";
    const zone = MOCK_ZONES.find((z) => z.id === zoneId);
    if (!zone) {
      throw {
        status: 404,
        code: "NOT_FOUND",
        message: "Zone not found",
        details: null,
        requestId: "mock-req-003",
      };
    }
    return zone as T;
  }

  // 4. Crowd Endpoints
  if (safePath === "/crowd/overview" && method === "GET") {
    const overview: CrowdCurrentOut[] = MOCK_ZONES.map((z) => {
      const existing = MOCK_CROWD[z.id];
      if (existing) return existing;
      return {
        zone_id: z.id,
        level: "unknown",
        occupancy_pct: null,
        vehicles: null,
        pedestrians: null,
        observed_at: null,
        data_state: "unknown",
        provenance: "simulated",
      };
    });
    return overview as T;
  }

  const crowdZoneMatch = safePath.match(/^\/crowd\/zones\/([^/]+)\/current$/);
  if (crowdZoneMatch && method === "GET") {
    const zoneId = crowdZoneMatch[1] ?? "";
    const crowd = MOCK_CROWD[zoneId];
    if (crowd) return crowd as T;
    return {
      zone_id: zoneId,
      level: "unknown",
      occupancy_pct: null,
      vehicles: null,
      pedestrians: null,
      observed_at: null,
      data_state: "unknown",
      provenance: "simulated",
    } as T;
  }

  const crowdSeriesMatch = safePath.match(/^\/crowd\/zones\/([^/]+)\/series$/);
  if (crowdSeriesMatch && method === "GET") {
    const zoneId = crowdSeriesMatch[1] ?? "";
    const metric =
      (query.metric as "vehicles" | "pedestrians" | "occupancy_pct" | "density") ||
      "vehicles";
    const fromStr =
      query.from ?? new Date(Date.now() - 7 * 86400000).toISOString();
    const toStr = query.to ?? new Date().toISOString();
    const intervalMin = parseInt(query.interval_min ?? "15", 10);

    const fromDate = new Date(fromStr);
    const toDate = new Date(toStr);
    if (
      isNaN(fromDate.getTime()) ||
      isNaN(toDate.getTime()) ||
      fromDate >= toDate
    ) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Invalid time range: from must be before to",
        details: null,
        requestId: "mock-crowd-422",
      };
    }
    const diffDays =
      (toDate.getTime() - fromDate.getTime()) / 86400000;
    if (diffDays > 31) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Time range exceeds maximum limit of 31 days",
        details: null,
        requestId: "mock-crowd-422-range",
      };
    }

    const points: SeriesPoint[] = [];
    const stepMs = Math.max(intervalMin * 60000, 300000);
    const count = Math.min(
      Math.floor((toDate.getTime() - fromDate.getTime()) / stepMs),
      100
    );

    const isStale = zoneId === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const isUnavailable = zoneId === "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

    for (let i = 0; i <= count; i++) {
      const ts = new Date(fromDate.getTime() + i * stepMs).toISOString();
      if (isUnavailable) {
        points.push({ ts, value: null, quality: "none" });
      } else if (isStale && i > count / 2) {
        points.push({ ts, value: null, quality: "stale" });
      } else if (i === 4 || i === 8) {
        points.push({ ts, value: null, quality: "partial" });
      } else {
        const baseVal =
          metric === "occupancy_pct" ? 65 : metric === "pedestrians" ? 80 : 35;
        const variation = Math.sin(i * 0.5) * 15 + ((i % 3) - 1) * 5;
        const val = Math.max(0, Math.round(baseVal + variation));
        points.push({
          ts,
          value: val,
          quality: i === 6 ? "partial" : "ok",
        });
      }
    }

    const seriesOut: SeriesOut = {
      zone_id: zoneId,
      metric,
      interval_min: intervalMin,
      points,
      provenance: "simulated",
    };
    return seriesOut as T;
  }

  const crowdPeaksMatch = safePath.match(
    /^\/crowd\/zones\/([^/]+)\/peak-hours$/
  );
  if (crowdPeaksMatch && method === "GET") {
    const zoneId = crowdPeaksMatch[1] ?? "";
    const metric = query.metric || "vehicles";
    const days = parseInt(query.days ?? "28", 10);

    const isStaleOrShort =
      zoneId === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" ||
      zoneId === "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const n_days = isStaleOrShort ? 7 : days;

    const by_hour: HourStat[] = [];
    for (let h = 0; h < 24; h++) {
      if (isStaleOrShort) {
        by_hour.push({
          hour: h,
          mean: h >= 8 && h <= 20 ? Math.round(20 + Math.sin(h) * 10) : 5,
          p90: null,
        });
      } else {
        const peakFactor =
          (h >= 9 && h <= 12) || (h >= 17 && h <= 20) ? 1.8 : 0.6;
        const base = metric === "occupancy_pct" ? 45 : 30;
        const mean = Math.round(base * peakFactor);
        by_hour.push({
          hour: h,
          mean,
          p90: Math.round(mean * 1.25),
        });
      }
    }

    const by_weekday: WeekdayStat[] = [];
    for (let w = 0; w < 7; w++) {
      const isWeekend = w === 0 || w === 6;
      by_weekday.push({
        weekday: w,
        mean: isStaleOrShort ? null : isWeekend ? 55 : 75,
      });
    }

    const peaksOut: PeakHoursOut = {
      zone_id: zoneId,
      metric,
      by_hour,
      by_weekday,
      n_days,
      provenance: "simulated",
    };
    return peaksOut as T;
  }

  // 5. Part B: Field Devices & Maintenance Endpoints
  if (safePath === "/devices/cameras" && method === "GET") {
    const zoneId = query.zone_id;
    const status = query.status;
    let list = [...MOCK_CAMERAS];
    if (zoneId) {
      list = list.filter((c) => c.zone_id === zoneId);
    }
    if (status) {
      list = list.filter((c) => c.status === status);
    }
    return list as T;
  }

  if (safePath === "/devices/cameras" && method === "POST") {
    const body = (init?.body ?? {}) as {
      zone_id: string;
      name: string;
      config?: { interval_s?: number; conf_threshold?: number; area_m2?: number | null };
    };
    const newCamera: CameraOut = {
      id: `cam-${Date.now()}`,
      zone_id: body.zone_id,
      name: body.name,
      status: "provisioned",
      last_seen_at: null,
      config: {
        interval_s: body.config?.interval_s ?? 10,
        conf_threshold: body.config?.conf_threshold ?? 0.5,
        area_m2: body.config?.area_m2 ?? null,
      },
      is_active: true,
    };
    MOCK_CAMERAS.push(newCamera);
    const created: CameraCreated = {
      camera: newCamera,
      device_secret: `sec_${Math.random().toString(36).slice(2, 12)}_${Date.now()}`,
    };
    return created as T;
  }

  const rotateSecretMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/rotate-secret$/);
  if (rotateSecretMatch && method === "POST") {
    const newSecret = `sec_rot_${Math.random().toString(36).slice(2, 12)}_${Date.now()}`;
    return { device_secret: newSecret } as T;
  }

  const cameraConfigMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/config$/);
  if (cameraConfigMatch && method === "PATCH") {
    const camId = cameraConfigMatch[1] ?? "";
    const cam = MOCK_CAMERAS.find((c) => c.id === camId);
    if (!cam) {
      throw {
        status: 404,
        code: "NOT_FOUND",
        message: "Camera not found",
        details: null,
        requestId: "mock-cam-404",
      };
    }
    const body = (init?.body ?? {}) as Partial<CameraOut["config"]>;
    cam.config = { ...cam.config, ...body };
    return cam as T;
  }

  const cameraMappingsMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/mappings$/);
  if (cameraMappingsMatch && method === "GET") {
    const camId = cameraMappingsMatch[1] ?? "";
    return (MOCK_MAPPINGS[camId] ?? []) as T;
  }

  const putMappingMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/mappings\/([^/]+)$/);
  if (putMappingMatch && method === "PUT") {
    const camId = putMappingMatch[1] ?? "";
    const bayId = putMappingMatch[2] ?? "";
    const body = (init?.body ?? {}) as { roi_polygon: [number, number][] };

    // Check if bay is mapped to another camera
    for (const [otherCamId, maps] of Object.entries(MOCK_MAPPINGS)) {
      if (otherCamId !== camId && maps.some((m) => m.bay_id === bayId)) {
        throw {
          status: 409,
          code: "BAY_ALREADY_MAPPED",
          message: "Bay already mapped to another camera",
          details: null,
          requestId: "mock-map-409",
        };
      }
    }

    if (!MOCK_MAPPINGS[camId]) {
      MOCK_MAPPINGS[camId] = [];
    }
    const list = MOCK_MAPPINGS[camId]!;
    const existingIdx = list.findIndex((m) => m.bay_id === bayId);
    const newMapping: MappingOut = {
      id: existingIdx >= 0 ? list[existingIdx]!.id : `map-${Date.now()}`,
      camera_id: camId,
      bay_id: bayId,
      roi_polygon: body.roi_polygon ?? [],
    };
    if (existingIdx >= 0) {
      list[existingIdx] = newMapping;
    } else {
      list.push(newMapping);
    }
    return newMapping as T;
  }

  if (putMappingMatch && method === "DELETE") {
    const camId = putMappingMatch[1] ?? "";
    const bayId = putMappingMatch[2] ?? "";
    if (MOCK_MAPPINGS[camId]) {
      MOCK_MAPPINGS[camId] = MOCK_MAPPINGS[camId]!.filter((m) => m.bay_id !== bayId);
    }
    return undefined as T;
  }

  const cameraHealthMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/health$/);
  if (cameraHealthMatch && method === "GET") {
    const camId = cameraHealthMatch[1] ?? "";
    return (MOCK_HEALTH[camId] ?? []) as T;
  }

  const cameraDeleteMatch = safePath.match(/^\/devices\/cameras\/([^/]+)$/);
  if (cameraDeleteMatch && method === "DELETE") {
    const camId = cameraDeleteMatch[1] ?? "";
    const cam = MOCK_CAMERAS.find((c) => c.id === camId);
    if (cam) {
      cam.is_active = false;
      cam.status = "offline";
    }
    return undefined as T;
  }

  if (safePath === "/devices/maintenance" && method === "GET") {
    const openOnly = query.open_only === "true";
    let list = [...MOCK_MAINTENANCE];
    if (openOnly) {
      list = list.filter((m) => m.resolved_at === null);
    }
    return list as T;
  }

  const startMaintMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/maintenance$/);
  if (startMaintMatch && method === "POST") {
    const camId = startMaintMatch[1] ?? "";
    const cam = MOCK_CAMERAS.find((c) => c.id === camId);
    const body = (init?.body ?? {}) as { description?: string };
    const desc = body.description ?? "";
    if (desc.length < 3 || desc.length > 500) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Description must be between 3 and 500 characters",
        details: null,
        requestId: "mock-maint-422",
      };
    }
    if (cam) {
      cam.status = "maintenance";
      const live = MOCK_LIVE[cam.zone_id];
      if (live) {
        live.data_state = "unavailable";
      }
    }
    const newEvent: MaintenanceEventOut = {
      id: `maint-${Date.now()}`,
      camera_id: camId,
      zone_id: cam ? cam.zone_id : null,
      kind: "repair",
      description: desc,
      opened_by: currentMockUser?.id ?? "22222222-2222-4222-8222-222222222222",
      resolved_by: null,
      opened_at: new Date().toISOString(),
      resolved_at: null,
    };
    MOCK_MAINTENANCE.unshift(newEvent);
    return newEvent as T;
  }

  const resolveMaintMatch = safePath.match(/^\/devices\/cameras\/([^/]+)\/maintenance\/resolve$/);
  if (resolveMaintMatch && method === "POST") {
    const camId = resolveMaintMatch[1] ?? "";
    const openEvent = MOCK_MAINTENANCE.find(
      (m) => m.camera_id === camId && m.resolved_at === null
    );
    if (!openEvent) {
      throw {
        status: 409,
        code: "NO_OPEN_MAINTENANCE_EVENT",
        message: "No open maintenance event",
        details: null,
        requestId: "mock-maint-409",
      };
    }
    openEvent.resolved_at = new Date().toISOString();
    openEvent.resolved_by =
      currentMockUser?.id ?? "22222222-2222-4222-8222-222222222222";
    // Rule: camera remains in "maintenance" until its next heartbeat!
    return openEvent as T;
  }

  // 6. Forecast & Availability Endpoints
  const forecastZoneMatch = safePath.match(/^\/forecast\/zones\/([^/]+)$/);
  if (forecastZoneMatch && method === "GET") {
    const zoneId = forecastZoneMatch[1] ?? "";
    const target =
      (query.target as
        | "occupancy_pct"
        | "vehicle_count"
        | "pedestrian_count") || "occupancy_pct";
    const horizonH = parseInt(query.horizon_h ?? "24", 10);

    if (horizonH < 1 || horizonH > 168) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Horizon must be between 1 and 168 hours",
        details: null,
        requestId: "mock-forecast-422",
      };
    }

    if (zoneId === "dddddddd-dddd-4ddd-8ddd-dddddddddddd") {
      const unavail: ForecastOut = {
        zone_id: zoneId,
        target,
        status: "unavailable",
        reason:
          "Insufficient historical data for forecasting: camera offline or data too old",
        model_version: null,
        trained_on: null,
        generated_at: null,
        interval_level: null,
        points: [],
        provenance: "simulated",
      };
      return unavail as T;
    }

    const trainedOn =
      zoneId === "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
        ? "none"
        : "simulated";
    const modelVersion =
      trainedOn === "none" ? "baseline-seasonal-v1" : "yolo-arima-v2.1";
    const now = Date.now();
    const points: ForecastPoint[] = [];

    for (let h = 1; h <= Math.min(horizonH, 48); h++) {
      const target_ts = new Date(now + h * 3600000).toISOString();
      const base =
        target === "occupancy_pct"
          ? 60
          : target === "pedestrian_count"
          ? 70
          : 40;
      const hourOfDay = new Date(now + h * 3600000).getHours();
      const peak = hourOfDay >= 10 && hourOfDay <= 19 ? 15 : -15;
      const mean = Math.max(
        5,
        Math.min(95, Math.round(base + peak + Math.sin(h * 0.4) * 8))
      );
      const lower = h === 5 ? null : Math.max(0, mean - 12);
      const upper = h === 5 ? null : Math.min(100, mean + 12);
      points.push({
        target_ts,
        mean,
        lower,
        upper,
      });
    }

    const forecastOut: ForecastOut = {
      zone_id: zoneId,
      target,
      status: "ok",
      reason: null,
      model_version: modelVersion,
      trained_on: trainedOn,
      generated_at: new Date(now - 600000).toISOString(),
      interval_level: 90,
      points,
      provenance: "simulated",
    };
    return forecastOut as T;
  }

  if (safePath === "/forecast/models" && method === "GET") {
    const target = query.target;
    let list = [...MOCK_MODELS];
    if (target) {
      list = list.filter((m) => m.target === target);
    }
    return list as T;
  }

  if (safePath === "/availability/estimate" && method === "POST") {
    const body = (init?.body ?? {}) as AvailabilityRequest;
    const zoneId = body.zone_id;
    const arrivalTime =
      body.arrival_time ?? new Date(Date.now() + 3600000).toISOString();
    const now = new Date().toISOString();

    if (zoneId === "dddddddd-dddd-4ddd-8ddd-dddddddddddd") {
      const unavail: AvailabilityOut = {
        zone_id: zoneId,
        status: "unavailable",
        reason: "Camera offline or data too old: no live telemetry available",
        probability: null,
        expected_available: null,
        expected_occupancy_pct: null,
        crowd_level: "unknown",
        requested_arrival_time: arrivalTime,
        estimated_arrival_time: arrivalTime,
        generated_at: now,
        data_freshness_s: null,
        data_state: "unavailable",
        reliability: "unavailable",
        uncertainty: null,
        method: "monte_carlo",
        n_simulations: null,
        provenance: "simulated",
      };
      return unavail as T;
    }

    const avail: AvailabilityOut = {
      zone_id: zoneId,
      status: "ok",
      reason: null,
      probability: 82.5,
      expected_available: 8,
      expected_occupancy_pct: 60.0,
      crowd_level: "moderate",
      requested_arrival_time: arrivalTime,
      estimated_arrival_time: arrivalTime,
      generated_at: now,
      data_freshness_s: 18,
      data_state: "live",
      reliability: "high",
      uncertainty: { lower: 5, upper: 11 },
      method: "monte_carlo",
      n_simulations: 1000,
      provenance: "simulated",
    };
    return avail as T;
  }

  // 7. Operations, Notifications & Manual Override Endpoints
  if (safePath === "/notifications" && method === "GET") {
    const unreadOnly = query.unread_only === "true";
    let list = [...MOCK_NOTIFICATIONS];
    if (unreadOnly) {
      list = list.filter((n) => n.read_at === null);
    }
    const page: Page<NotificationOut> = {
      items: list,
      total: list.length,
      limit: parseInt(query.limit ?? "20", 10),
      offset: parseInt(query.offset ?? "0", 10),
    };
    return page as T;
  }

  const notifReadMatch = safePath.match(/^\/notifications\/([^/]+)\/read$/);
  if (notifReadMatch && method === "POST") {
    const notifId = notifReadMatch[1] ?? "";
    const notif = MOCK_NOTIFICATIONS.find((n) => n.id === notifId);
    if (!notif) {
      throw {
        status: 404,
        code: "NOT_FOUND",
        message: "Notification not found",
        details: null,
        requestId: "mock-notif-404",
      };
    }
    notif.read_at = new Date().toISOString();
    return notif as T;
  }

  if (safePath === "/notifications/read-all" && method === "POST") {
    let updated = 0;
    const now = new Date().toISOString();
    for (const n of MOCK_NOTIFICATIONS) {
      if (!n.read_at) {
        n.read_at = now;
        updated++;
      }
    }
    return { updated } as T;
  }

  if (safePath === "/admin/occupancy-override" && method === "POST") {
    const body = (init?.body ?? {}) as {
      bay_id?: string;
      state?: "occupied" | "free" | "unknown";
      reason?: string;
    };
    const bayId = body.bay_id ?? "";
    const state = body.state ?? "unknown";
    const reason = body.reason?.trim() ?? "";

    if (reason.length < 5 || reason.length > 300) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Reason must be between 5 and 300 characters",
        details: null,
        requestId: "mock-override-422",
      };
    }

    let foundBay: BayWithStatus | null = null;
    for (const bays of Object.values(MOCK_BAYS)) {
      const match = bays.find((b) => b.bay.id === bayId);
      if (match) {
        foundBay = match;
        break;
      }
    }

    if (!foundBay) {
      throw {
        status: 404,
        code: "NOT_FOUND",
        message: "Bay not found",
        details: null,
        requestId: "mock-override-404",
      };
    }

    foundBay.status.occupancy = state;
    foundBay.status.data_state = "live";
    foundBay.status.provenance = "manual";
    foundBay.status.observed_at = new Date().toISOString();

    const result: BayStatusOut = {
      bay_id: bayId,
      occupancy: state,
      reserved: foundBay.status.reserved,
      observed_at: foundBay.status.observed_at,
      data_state: "live",
      provenance: "manual",
    };
    return result as T;
  }

  // 8. Reports Endpoints
  const reportsMatch = safePath.match(/^\/reports\/([^/]+)$/);
  if (reportsMatch && method === "GET") {
    const reportType = reportsMatch[1] ?? "";
    const format = query.format ?? "json";
    const fromStr =
      query.from ?? new Date(Date.now() - 7 * 86400000).toISOString();
    const toStr = query.to ?? new Date().toISOString();
    const fromDate = new Date(fromStr);
    const toDate = new Date(toStr);

    if (
      isNaN(fromDate.getTime()) ||
      isNaN(toDate.getTime()) ||
      fromDate >= toDate
    ) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Invalid time range: from must be before to",
        details: null,
        requestId: "mock-report-422",
      };
    }
    const diffDays =
      (toDate.getTime() - fromDate.getTime()) / 86400000;
    if (diffDays > 366) {
      throw {
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Narrow the range: time range must be 366 days or fewer",
        details: null,
        requestId: "mock-report-422-range",
      };
    }

    let columns: string[] = [];
    let rows: unknown[][] = [];
    const notes: string[] = [
      "Rejected-future telemetry messages are not stored",
      "Empty cells indicate missing buckets, never zero",
    ];

    if (reportType === "occupancy-summary") {
      columns = [
        "Timestamp",
        "Zone ID",
        "Occupancy (%)",
        "Occupied Bays",
        "Available Bays",
        "Quality",
      ];
      rows = [
        [
          "2026-11-20T08:00:00Z",
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          45.0,
          9,
          11,
          "ok",
        ],
        [
          "2026-11-20T09:00:00Z",
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          75.0,
          15,
          5,
          "ok",
        ],
        [
          "2026-11-20T10:00:00Z",
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          null,
          null,
          null,
          "missing",
        ],
        [
          "2026-11-20T11:00:00Z",
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          80.0,
          16,
          4,
          "partial",
        ],
        [
          "2026-11-20T12:00:00Z",
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          null,
          null,
          null,
          "stale",
        ],
      ];
    } else if (reportType === "peak-hours") {
      columns = [
        "Hour of Day",
        "Metric",
        "Mean Value",
        "P90 Value",
        "Confidence",
      ];
      rows = [
        [8, "vehicles", 22, 28, "high"],
        [9, "vehicles", 45, 52, "high"],
        [10, "vehicles", 48, 55, "high"],
        [11, "vehicles", 35, 42, "medium"],
        [12, "vehicles", null, null, "no_data"],
      ];
      notes.push("Peak hours calculated from last 28 days of telemetry");
    } else if (reportType === "reservations-summary") {
      columns = [
        "Date",
        "Kind",
        "Total Bookings",
        "Completed",
        "Cancelled",
        "No-Show Rate (%)",
      ];
      rows = [
        ["2026-11-21", "loading", 14, 12, 1, 7.1],
        ["2026-11-22", "loading", 18, 15, 2, 5.5],
        ["2026-11-23", "parking", 32, 28, 3, 3.1],
        ["2026-11-24", "all", null, null, null, null],
      ];
    } else if (reportType === "data-quality") {
      columns = [
        "Zone ID",
        "Camera ID",
        "Coverage Ratio",
        "Heartbeats Expected",
        "Heartbeats Received",
        "Status",
      ];
      rows = [
        [
          "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          "10000000-0000-4000-8000-000000000001",
          0.98,
          8640,
          8467,
          "ok",
        ],
        [
          "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          "20000000-0000-4000-8000-000000000002",
          0.62,
          8640,
          5356,
          "degraded",
        ],
        [
          "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          "30000000-0000-4000-8000-000000000003",
          0.05,
          8640,
          432,
          "offline",
        ],
      ];
      notes.push("Available to field operators and municipal admins");
    } else if (reportType === "forecast-evaluation") {
      columns = [
        "Horizon (h)",
        "Target",
        "MAE",
        "RMSE",
        "MAPE (%)",
        "Coverage",
      ];
      rows = [
        [1, "occupancy_pct", 2.8, 3.5, 5.2, 0.96],
        [6, "occupancy_pct", 4.1, 5.4, 8.1, 0.92],
        [12, "occupancy_pct", 5.9, 7.8, 12.0, 0.88],
        [24, "occupancy_pct", 7.4, 9.6, 15.3, 0.84],
      ];
      notes.push("Evaluated against simulated test partition");
    } else {
      columns = ["Item", "Value"];
      rows = [["Sample", 1]];
    }

    if (format === "csv") {
      const headerLine = columns
        .map((c) => `"${c.replace(/"/g, '""')}"`)
        .join(",");
      const dataLines = rows.map((row) =>
        row
          .map((val) =>
            val === null || val === undefined
              ? ""
              : typeof val === "number"
              ? String(val)
              : `"${String(val).replace(/"/g, '""')}"`
          )
          .join(",")
      );
      const csvContent = [headerLine, ...dataLines].join("\r\n");
      return csvContent as unknown as T;
    }

    const table: ReportTable = {
      columns,
      rows,
      notes,
      provenance: "simulated",
    };
    return table as T;
  }

  // Not found fallback
  throw {
    status: 404,
    code: "NOT_FOUND",
    message: `Mock endpoint not found: ${method} ${safePath}`,
    details: null,
    requestId: "mock-err-404",
  };
}
