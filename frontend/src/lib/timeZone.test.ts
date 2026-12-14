import { describe, expect, it } from 'vitest'
import { getEffectiveTimeZone } from './timeZone'

describe('timezone compatibility', () => {
  it.each([
    ['America/Vancouver', '2026-11-01T09:00:00Z', 'Etc/GMT+7'],
    ['America/Edmonton', '2026-11-01T08:00:00Z', 'Etc/GMT+6'],
    ['Africa/Casablanca', '2026-09-20T01:00:00Z', 'Etc/GMT'],
    ['America/Winnipeg', '2026-11-01T07:00:00Z', 'Etc/GMT+5'],
    ['America/Havana', '2026-11-01T05:00:00Z', 'Etc/GMT+4'],
  ])('applies %s compatibility only from its transition', (zone, start, effective) => {
    const instant = Date.parse(start)
    expect(getEffectiveTimeZone(new Date(instant - 1), zone)).toBe(zone)
    expect(getEffectiveTimeZone(new Date(instant), zone)).toBe(effective)
    expect(getEffectiveTimeZone(new Date('2026-01-01T00:00:00Z'), zone)).toBe(zone)
  })

  it('ends the temporary Havana rule at its 2027 return to standard time', () => {
    expect(getEffectiveTimeZone(new Date('2027-11-07T04:59:59.999Z'), 'America/Havana')).toBe('Etc/GMT+4')
    expect(getEffectiveTimeZone(new Date('2027-11-07T05:00:00Z'), 'America/Havana')).toBe('America/Havana')
  })

  it('preserves other cities and fixed offsets', () => {
    for (const zone of ['America/Toronto', 'America/Los_Angeles', 'Asia/Tokyo', 'Etc/GMT+7']) {
      expect(getEffectiveTimeZone(new Date('2026-12-27T13:00:00Z'), zone)).toBe(zone)
    }
  })
})
