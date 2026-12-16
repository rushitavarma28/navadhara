import { FESTIVALS } from './festivals'
import type { FestivalDef } from './types'

/**
 * Navadhara's civic calendar, derived from the simulation clock.
 * Day 1 of a city maps to 1 Jan 2026; each game day (24 game hours)
 * advances the calendar by one date. Lunar/computus festivals resolve
 * through each def's annually-updateable `byYear` table.
 */

export interface CalendarDate {
  year: number
  month: number // 1-12
  day: number // 1-31
  /** days since 1 Jan 2026 */
  epochDay: number
}

const DAY_MS = 86_400_000
const BASE_YEAR = 2026
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function gameDate(totalHours: number): CalendarDate {
  const epochDay = Math.floor(totalHours / 24)
  const d = new Date(Date.UTC(BASE_YEAR, 0, 1 + epochDay))
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), epochDay }
}

export function dateKey(d: { year: number; month: number; day: number }): string {
  return `${d.year}-${d.month}-${d.day}`
}

export function formatCalendarDate(d: { year: number; month: number; day: number }): string {
  return `${d.day} ${MONTH_NAMES[d.month - 1] ?? ''} ${d.year}`
}

export function festivalDateForYear(def: FestivalDef, year: number): { month: number; day: number; approx: boolean } | null {
  const cal = def.calendar
  if (!cal) return null
  const hit = cal.byYear?.[year]
  if (hit) return { month: hit[0], day: hit[1], approx: !!cal.approx }
  return { month: cal.month, day: cal.day, approx: !!cal.approx }
}

function epochDayOf(year: number, month: number, day: number): number {
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(BASE_YEAR, 0, 1)) / DAY_MS)
}

/** Festivals whose observance falls on the current game date. */
export function festivalsOn(totalHours: number): FestivalDef[] {
  const today = gameDate(totalHours)
  return FESTIVALS.filter((def) => {
    const d = festivalDateForYear(def, today.year)
    return d && d.month === today.month && d.day === today.day
  })
}

export interface UpcomingFestival {
  def: FestivalDef
  date: CalendarDate
  daysUntil: number
  approx: boolean
}

/** Next observances from today, across year boundaries (lunar tables roll over). */
export function upcomingFestivals(totalHours: number, count = 6): UpcomingFestival[] {
  const today = gameDate(totalHours)
  const out: UpcomingFestival[] = []
  for (let year = today.year - 1; year <= today.year + 2; year++) {
    for (const def of FESTIVALS) {
      const d = festivalDateForYear(def, year)
      if (!d) continue
      const epoch = epochDayOf(year, d.month, d.day)
      const daysUntil = epoch - today.epochDay
      if (daysUntil < 0) continue
      out.push({ def, date: { year, month: d.month, day: d.day, epochDay: epoch }, daysUntil, approx: d.approx })
    }
  }
  out.sort((a, b) => a.daysUntil - b.daysUntil || a.def.name.localeCompare(b.def.name))
  return out.slice(0, count)
}

export function nextFestival(totalHours: number): UpcomingFestival | null {
  return upcomingFestivals(totalHours, 1)[0] ?? null
}
