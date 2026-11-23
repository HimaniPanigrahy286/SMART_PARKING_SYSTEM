// All user-facing times are shown in India Standard Time (storage/JSON stay UTC).
export const IST = "Asia/Kolkata";

export function formatIstTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false });
}

export function formatIstDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric" });
}

export function formatIstDateTime(iso: string): string {
  return `${formatIstDate(iso)}, ${formatIstTime(iso)} IST`;
}

/** "HH:MM – HH:MM" in IST. */
export function formatIstRange(startIso: string, endIso: string): string {
  return `${formatIstTime(startIso)} – ${formatIstTime(endIso)}`;
}

/** Parse "YYYY-MM-DD" + "HH:MM" entered as IST wall-clock time. Returns null if invalid. */
export function parseIstInput(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{1,2}:\d{2}$/.test(time)) return null;
  const hhmm = time.length === 4 ? `0${time}` : time;
  const d = new Date(`${date}T${hhmm}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "YYYY-MM-DD" and "HH:MM" of an instant, in IST. */
export function toIstInputParts(iso: string): { date: string; time: string } {
  return {
    date: new Date(iso).toLocaleDateString("en-CA", { timeZone: IST }),
    time: formatIstTime(iso),
  };
}
