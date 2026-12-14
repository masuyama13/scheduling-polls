import { CITY_CATALOG } from '../data/cityCatalog.ts'

export function getInitialTimeZone(fallbackTimeZone: string) {
  let browserTimeZone: string | undefined

  try {
    browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    browserTimeZone = undefined
  }

  return CITY_CATALOG.find((city) => city.timeZone === browserTimeZone)?.timeZone ?? fallbackTimeZone
}

// Compatibility for browsers whose bundled tzdb predates the 2026 changes.
// Start at the first instant whose UTC offset differs from the previous rules.
// Sources: https://www.iana.org/time-zones/releases/2026b (Vancouver),
// https://www.iana.org/time-zones/releases/2026c (Edmonton and Casablanca),
// https://www.iana.org/time-zones/releases/2026e (Winnipeg), and
// https://www.iana.org/time-zones/releases/2026f (Havana).
const compatibilityRules: Record<string, { start: number; end?: number; timeZone: string }> = {
  'America/Vancouver': { start: Date.parse('2026-11-01T09:00:00Z'), timeZone: 'Etc/GMT+7' },
  'America/Edmonton': { start: Date.parse('2026-11-01T08:00:00Z'), timeZone: 'Etc/GMT+6' },
  'Africa/Casablanca': { start: Date.parse('2026-09-20T01:00:00Z'), timeZone: 'Etc/GMT' },
  'America/Winnipeg': { start: Date.parse('2026-11-01T07:00:00Z'), timeZone: 'Etc/GMT+5' },
  'America/Havana': {
    start: Date.parse('2026-11-01T05:00:00Z'),
    // Cuba returns to standard time at 00:00 standard time (05:00 UTC).
    end: Date.parse('2027-11-07T05:00:00Z'),
    timeZone: 'Etc/GMT+4',
  },
}

export function getEffectiveTimeZone(date: Date, timeZone: string) {
  const rule = compatibilityRules[timeZone]
  const instant = date.getTime()
  return rule && instant >= rule.start && (rule.end === undefined || instant < rule.end) ? rule.timeZone : timeZone
}
