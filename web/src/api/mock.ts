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
} from "./types";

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
    centroid: { lat: 20.2780, lon: 85.843 },
    operating_schedule: null,
    crowd_thresholds_configured: false,
    reservations_enabled: false,
    capacity: 6,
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
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc": [
    {
      bay: {
        id: "c0000001-0000-4000-8000-000000000001",
        facility_id: "f0000002-0000-4000-8000-000000000002",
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
        facility_id: "f0000002-0000-4000-8000-000000000002",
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
};

let currentMockUser: UserOut | null = null;

export function setMockUser(user: UserOut | null) {
  currentMockUser = user;
}

export function getMockUser(): UserOut | null {
  return currentMockUser;
}

export async function handleMockRequest<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();

  // /auth/login
  if (path === "/auth/login" && method === "POST") {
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

  // /auth/refresh
  if (path === "/auth/refresh" && method === "POST") {
    if (!currentMockUser) {
      // Default to municipal admin if none active
      currentMockUser = MOCK_USERS["municipal@parksmart.local"] ?? null;
    }
    const tokens: TokenPair = {
      access_token: `mock-access-${currentMockUser?.id ?? "anon"}`,
      refresh_token: `mock-refresh-${currentMockUser?.id ?? "anon"}`,
      token_type: "bearer",
      expires_in: 900,
    };
    return tokens as T;
  }

  // /auth/logout
  if (path === "/auth/logout" && method === "POST") {
    currentMockUser = null;
    return undefined as T;
  }

  // /auth/register
  if (path === "/auth/register" && method === "POST") {
    const body = (init?.body ?? {}) as { email: string; full_name: string; role?: string; business_name?: string };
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

  // /users/me
  if (path === "/users/me" && method === "GET") {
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

  // /zones
  if (path === "/zones" && method === "GET") {
    const page: Page<ZoneOut> = {
      items: MOCK_ZONES,
      total: MOCK_ZONES.length,
      limit: 50,
      offset: 0,
    };
    return page as T;
  }

  // /zones/{id}/live
  const zoneLiveMatch = path.match(/^\/zones\/([^/]+)\/live$/);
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

  // /zones/{id}/bays
  const zoneBaysMatch = path.match(/^\/zones\/([^/]+)\/bays$/);
  if (zoneBaysMatch && method === "GET") {
    const zoneId = zoneBaysMatch[1] ?? "";
    return (MOCK_BAYS[zoneId] ?? []) as T;
  }

  // /zones/{id}
  const zoneMatch = path.match(/^\/zones\/([^/]+)$/);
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

  // /crowd/overview
  if (path === "/crowd/overview" && method === "GET") {
    const overview: CrowdCurrentOut[] = MOCK_ZONES.map((z) => ({
      zone_id: z.id,
      level: "moderate",
      occupancy_pct: 60,
      vehicles: 12,
      pedestrians: 25,
      observed_at: new Date().toISOString(),
      data_state: "live",
      provenance: "simulated",
    }));
    return overview as T;
  }

  // Fallback for any other endpoint
  return {} as T;
}
