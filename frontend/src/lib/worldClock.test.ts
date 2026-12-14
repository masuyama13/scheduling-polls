import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import i18n from '../i18n/index.ts'
import {
  MAX_CITIES,
  WORLD_CLOCK_STORAGE_KEY,
  detectPrimaryCity,
  buildHourlyTimeline,
  formatTimelineCell,
  formatCurrentTime,
  formatLocalTimePreview,
  formatUtcOffset,
  getInstantsForLocalDateTime,
  getInitialCities,
  groupTimelineEntriesByHour,
  loadSelectedCities,
  normalizeSelectedCities,
  saveSelectedCities,
  searchCities,
  shiftDateInputValue,
} from './worldClock'

describe('world clock city state', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en')
  })

  beforeEach(() => {
    localStorage.clear()
  })

  it('detects a representative city from the browser time zone', () => {
    expect(detectPrimaryCity('Asia/Tokyo')?.key).toBe('tokyo')
    expect(getInitialCities('Asia/Tokyo')).toEqual([
      expect.objectContaining({ key: 'tokyo', primary: true }),
      expect.objectContaining({ key: 'toronto', primary: false }),
    ])

    expect(getInitialCities('America/Toronto')).toEqual([
      expect.objectContaining({ key: 'toronto', primary: true }),
      expect.objectContaining({ key: 'vancouver', primary: false }),
    ])
  })

  it('falls back to Vancouver and Toronto for an unsupported time zone', () => {
    expect(getInitialCities('Etc/Unknown')).toEqual([
      expect.objectContaining({ key: 'vancouver', primary: true }),
      expect.objectContaining({ key: 'toronto', primary: false }),
    ])
  })

  it('normalizes duplicates, invalid entries, and the city limit', () => {
    const value = Array.from({ length: MAX_CITIES + 2 }, (_, index) => ({
      key: index === 1 ? 'tokyo' : index === 0 ? 'vancouver' : `unknown-${index}`,
      primary: index === 1,
    }))

    expect(normalizeSelectedCities(value)).toEqual([
      expect.objectContaining({ key: 'vancouver', primary: false }),
      expect.objectContaining({ key: 'tokyo', primary: true }),
    ])
  })

  it('ignores stored cities with invalid field types', () => {
    expect(
      normalizeSelectedCities([
        { key: 'vancouver', primary: true },
        { key: 123, primary: false },
        { key: 'tokyo', primary: 'yes' },
        null,
      ]),
    ).toEqual([expect.objectContaining({ key: 'vancouver', primary: true })])
  })

  it('saves and restores selected cities', () => {
    const cities = getInitialCities('America/Vancouver')
    saveSelectedCities(cities)

    expect(localStorage.getItem(WORLD_CLOCK_STORAGE_KEY)).toBeTruthy()
    expect(loadSelectedCities()).toEqual(cities)
  })

  it('falls back to detected city when saved data is invalid', () => {
    localStorage.setItem(WORLD_CLOCK_STORAGE_KEY, '{invalid')

    expect(loadSelectedCities(localStorage, 'Europe/Berlin')).toEqual([
      expect.objectContaining({ key: 'berlin', primary: true }),
      expect.objectContaining({ key: 'toronto', primary: false }),
    ])
  })

  it('searches by city or region and excludes selected cities', () => {
    const selected = getInitialCities('America/Vancouver')

    expect(searchCities('canada', selected).map((city) => city.key)).toContain('montreal')
    expect(searchCities('vancouver', selected)).toEqual([])
  })

  it('searches by Japanese city and region names while retaining English aliases', async () => {
    await i18n.changeLanguage('ja')
    const selected = getInitialCities('America/Vancouver')

    expect(searchCities('東京', selected).map((city) => city.key)).toContain('tokyo')
    expect(searchCities('Tokyo', selected).map((city) => city.key)).toContain('tokyo')
    expect(searchCities('日本', selected).map((city) => city.key)).toContain('tokyo')
  })

  it("builds a 24-hour timeline from the primary city's local date", () => {
    const timeline = buildHourlyTimeline('2026-09-24', 'America/Vancouver')

    expect(timeline).toHaveLength(24)
    expect(formatTimelineCell(timeline[timeline.length - 1].instant, 'Asia/Tokyo').dateKey).toBe('2026-09-25')
  })

  it('formats World Clock times in 24-hour notation when requested', () => {
    const midnight = new Date('2026-09-24T07:00:00.000Z')
    const afternoon = new Date('2026-09-24T20:05:00.000Z')

    expect(formatTimelineCell(midnight, 'America/Vancouver', '24-hour')).toMatchObject({
      hour: '00',
      hour24: 0,
      period: '',
    })
    expect(formatTimelineCell(afternoon, 'America/Vancouver', '24-hour')).toMatchObject({
      hour: '13',
      hour24: 13,
      period: '',
    })
    expect(formatCurrentTime(afternoon, 'America/Vancouver', '24-hour')).toContain('13:05')
    expect(formatLocalTimePreview(afternoon, 'America/Vancouver', '24-hour')).toContain('13:05')

    const earlyMorning = new Date('2026-09-24T08:00:00.000Z')
    expect(formatTimelineCell(earlyMorning, 'America/Vancouver', '24-hour').hour).toBe('1')
  })

  it('localizes the time preview connector without changing the time notation', async () => {
    const instant = new Date('2026-09-24T16:05:00.000Z')

    expect(formatCurrentTime(instant, 'America/Vancouver', '12-hour')).toBe('Thu, Sep 24, 9:05 AM')

    await i18n.changeLanguage('ja')
    expect(formatCurrentTime(instant, 'Asia/Tokyo', '12-hour')).toBe('9月25日(金) 1:05 AM')
    expect(formatLocalTimePreview(instant, 'Asia/Tokyo', '12-hour')).toBe('9月25日(金) 1:05 AM')
  })

  it('formats timeline month markers for the active language', async () => {
    const instant = new Date('2026-09-24T16:00:00.000Z')

    expect(formatTimelineCell(instant, 'America/Vancouver').month).toBe('Sep')

    await i18n.changeLanguage('ja')
    expect(formatTimelineCell(instant, 'America/Vancouver').month).toBe('9')
  })

  it('moves the selected date without changing the time zone', () => {
    expect(shiftDateInputValue('2026-09-24', -7)).toBe('2026-09-17')
    expect(shiftDateInputValue('2026-09-24', 1)).toBe('2026-09-25')
  })

  it('handles a daylight-saving skipped local time in Seattle', () => {
    expect(getInstantsForLocalDateTime({ date: '2026-03-08', hour: 2, minute: 0 }, 'America/Los_Angeles')).toHaveLength(
      0,
    )

    const timeline = buildHourlyTimeline('2026-03-08', 'America/Los_Angeles')
    const columns = groupTimelineEntriesByHour(timeline)

    expect(columns).toHaveLength(24)
    expect(formatTimelineCell(columns[columns.length - 1][0].instant, 'America/Los_Angeles')).toMatchObject({
      dateKey: '2026-03-09',
      hour: '12',
      period: 'AM',
    })
  })

  it('handles a daylight-saving repeated local time in Seattle', () => {
    const timeline = buildHourlyTimeline('2026-11-01', 'America/Los_Angeles')
    const columns = groupTimelineEntriesByHour(timeline)

    expect(getInstantsForLocalDateTime({ date: '2026-11-01', hour: 1, minute: 0 }, 'America/Los_Angeles')).toHaveLength(
      2,
    )
    expect(columns).toHaveLength(24)
    expect(columns[1]).toHaveLength(1)
    expect(columns[2]).toHaveLength(1)
    expect(formatUtcOffset(columns[1][0].instant, 'America/Los_Angeles')).toBe('UTC-7')
    expect(formatUtcOffset(columns[2][0].instant, 'America/Los_Angeles')).toBe('UTC-8')
  })

  it('keeps Vancouver local times unique after the daylight-saving change', () => {
    expect(getInstantsForLocalDateTime({ date: '2026-11-01', hour: 1, minute: 0 }, 'America/Vancouver')).toHaveLength(1)
    expect(formatUtcOffset(new Date('2026-11-01T08:00:00.000Z'), 'America/Vancouver')).toBe('UTC-7')
  })
  it.each([
    ['America/Vancouver', 6, 'UTC-7'],
    ['America/Edmonton', 7, 'UTC-6'],
    ['Africa/Casablanca', 13, 'UTC+0'],
    ['America/Winnipeg', 8, 'UTC-5'],
    ['America/Havana', 9, 'UTC-4'],
  ])('keeps %s display and local time entry consistent', (zone, hour, offset) => {
    const instant = new Date('2026-12-27T13:00:00Z')
    expect(formatUtcOffset(instant, zone)).toBe(offset)
    expect(formatTimelineCell(instant, zone, '24-hour').hour24).toBe(hour)
    expect(getInstantsForLocalDateTime({ date: '2026-12-27', hour, minute: 0 }, zone)).toEqual([instant])
  })

  it('repeats the Casablanca hour when its permanent UTC rule starts', () => {
    expect(getInstantsForLocalDateTime({ date: '2026-09-20', hour: 1, minute: 30 }, 'Africa/Casablanca')).toEqual([
      new Date('2026-09-20T00:30:00Z'),
      new Date('2026-09-20T01:30:00Z'),
    ])
  })
})
