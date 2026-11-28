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
