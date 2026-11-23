import type { LiveEvent } from "../api/types";

export function useLiveStream(_opts: {
  onEvent: (e: LiveEvent) => void;
  onResync?: () => void;
  enabled?: boolean;
}): { connected: boolean; lastEventAt: number | null } {
  // Stub for Day 1 - Full SSE fetch streaming with Bearer token scheduled for Day 2
  return { connected: false, lastEventAt: null };
}
