import {
  AvailabilityOut,
  BayOut,
  CrowdCurrentOut,
  FacilityOut,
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

export const MOCK_USER: UserOut = {
  id: "user-driver-1",
  email: "driver@parksmart.demo",
  full_name: "Demo Driver",
  phone: "+91 98765 43210",
  status: "approved",
  roles: ["driver"],
  created_at: new Date(Date.now() - 86400000).toISOString(),
};

export const MOCK_ZONES_BASE: NearbyZoneOut[] = [
  {
    zone: {
      id: "zone-1-janpath",
      city_id: "city-bhubaneswar",
      name: "Janpath Commercial Hub",
      kind: "parking",
      centroid: { lat: 20.2708, lon: 85.8436 },
      operating_schedule: {
        all: [["06:00", "23:00"]],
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
        all: [["08:00", "22:00"]],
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
        all: [["00:00", "23:59"]],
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
        all: [["06:00", "21:00"]],
      },
      crowd_thresholds_configured: false,
      reservations_enabled: false,
      capacity: 25,
      is_active: true,
    },
    distance_m: 2100,
    available_bays: null, // Data truth: null available bays
    occupied_bays: null,
    unknown_bays: 25,
    data_state: "stale", // Stale data state
    observed_at: new Date(Date.now() - 400000).toISOString(),
    provenance: "simulated",
  },
];

export function getFreshMockZones(): NearbyZoneOut[] {
  const now = Date.now();
  return MOCK_ZONES_BASE.map((z) => ({
    ...z,
    observed_at: z.data_state === "stale" ? new Date(now - 400000).toISOString() : new Date(now).toISOString(),
  }));
}

export const LOADING_ZONES_BASE: ZoneOut[] = [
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
