/**
 * Calendar-date helpers operating on ISO `YYYY-MM-DD` strings (timezone-free),
 * which is how Postgres `date` columns are serialised.
 */
export type IsoDate = string;

const DAY_MS = 86_400_000;

export function toIsoDate(date: Date, timeZone?: string): IsoDate {
  if (!timeZone) return date.toISOString().slice(0, 10);
  // en-CA yields YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    date,
  );
}

export function parseIsoDate(value: IsoDate): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function addDays(value: IsoDate, days: number): IsoDate {
  return toIsoDate(new Date(parseIsoDate(value).getTime() + days * DAY_MS));
}

export function diffDays(a: IsoDate, b: IsoDate): number {
  return Math.round((parseIsoDate(a).getTime() - parseIsoDate(b).getTime()) / DAY_MS);
}

/** ISO week starts on Monday. */
export function startOfWeek(value: IsoDate): IsoDate {
  const day = parseIsoDate(value).getUTCDay(); // 0 = Sunday
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(value, offset);
}

export function startOfMonth(value: IsoDate): IsoDate {
  return `${value.slice(0, 7)}-01`;
}

export function dateRange(from: IsoDate, to: IsoDate): IsoDate[] {
  const out: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function lastNDays(today: IsoDate, n: number): IsoDate[] {
  return dateRange(addDays(today, -(n - 1)), today);
}

export type Bucket = "day" | "week" | "month";

export function bucketOf(value: IsoDate, bucket: Bucket): IsoDate {
  switch (bucket) {
    case "day":
      return value;
    case "week":
      return startOfWeek(value);
    case "month":
      return startOfMonth(value);
  }
}

/** Sums values per bucket, returning buckets sorted ascending. */
export function aggregateByBucket<T>(
  items: readonly T[],
  getDate: (item: T) => IsoDate,
  getValue: (item: T) => number,
  bucket: Bucket,
): { bucket: IsoDate; value: number }[] {
  const map = new Map<IsoDate, number>();
  for (const item of items) {
    const key = bucketOf(getDate(item), bucket);
    map.set(key, (map.get(key) ?? 0) + getValue(item));
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([b, value]) => ({ bucket: b, value }));
}

/** Dense daily series (missing days = 0) for charts and heatmaps. */
export function dailySeries<T>(
  items: readonly T[],
  getDate: (item: T) => IsoDate,
  getValue: (item: T) => number,
  from: IsoDate,
  to: IsoDate,
): { date: IsoDate; value: number }[] {
  const map = new Map<IsoDate, number>();
  for (const item of items) {
    const d = getDate(item);
    if (d >= from && d <= to) map.set(d, (map.get(d) ?? 0) + getValue(item));
  }
  return dateRange(from, to).map((date) => ({ date, value: map.get(date) ?? 0 }));
}

/** Offset (ms) of `timeZone` from UTC at instant `ts`, e.g. +7h for Asia/Ho_Chi_Minh. */
function zoneOffset(ts: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(ts))
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!, +parts.second!);
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/** Wall-clock time of day ("HH:MM:SS") of an instant in `timeZone`. */
export function localTimeOf(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(date);
}

/** The instant at which the wall clock in `timeZone` shows `date` + `time` ("HH:MM[:SS]"). DST-safe. */
export function zonedToUtc(date: IsoDate, time: string, timeZone: string): Date {
  const [h = 0, m = 0, s = 0] = time.split(":").map(Number);
  const [y, mo, d] = date.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, mo - 1, d, h, m, s);
  const first = guess - zoneOffset(guess, timeZone);
  // Re-check at the corrected instant in case it crossed a DST boundary.
  return new Date(guess - zoneOffset(first, timeZone));
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(value: IsoDate): number {
  return (parseIsoDate(value).getUTCDay() + 6) % 7;
}
