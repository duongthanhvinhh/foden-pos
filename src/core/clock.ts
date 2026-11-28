import { toIsoDate, type IsoDate } from "./dates";

/** Injectable time source so use cases stay deterministic under test. */
export interface Clock {
  now(): Date;
  today(): IsoDate;
  readonly timeZone: string;
}

export function systemClock(timeZone: string): Clock {
  return {
    timeZone,
    now: () => new Date(),
    today: () => toIsoDate(new Date(), timeZone),
  };
}

export function fixedClock(iso: string, timeZone = "UTC"): Clock {
  const date = new Date(iso);
  return { timeZone, now: () => date, today: () => toIsoDate(date, timeZone) };
}
