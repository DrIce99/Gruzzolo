import type { TxRow } from '../data/model'
import { Fmt } from '../ui/fmt'
import {
  type IsoDate, type YearMonth, addDays, addMonths, firstOfMonth, iso, lastOfMonth, toEpochDay, today, ymOf,
} from './dates'

export interface DateRange { start: IsoDate; end: IsoDate }
export const inRange = (d: IsoDate, r: DateRange) => d >= r.start && d <= r.end
export const rangeDays = (r: DateRange) => toEpochDay(r.end) - toEpochDay(r.start) + 1

export type Period =
  | { kind: 'month'; ym: YearMonth }
  | { kind: 'year'; year: number }
  | { kind: 'custom'; from: IsoDate; to: IsoDate }
  | { kind: 'all' }

export const currentMonth = (): Period => ({ kind: 'month', ym: ymOf(today()) })

export function periodRange(p: Period, all: TxRow[]): DateRange {
  switch (p.kind) {
    case 'month': return { start: firstOfMonth(p.ym), end: lastOfMonth(p.ym) }
    case 'year': return { start: iso(p.year, 1, 1), end: iso(p.year, 12, 31) }
    case 'custom': return { start: p.from, end: p.to }
    case 'all': {
      if (all.length === 0) { const t = today(); return { start: t, end: t } }
      let min = all[0].date, max = all[0].date
      for (const r of all) { if (r.date < min) min = r.date; if (r.date > max) max = r.date }
      return { start: min, end: max }
    }
  }
}

export function shiftPeriod(p: Period, n: number): Period {
  switch (p.kind) {
    case 'month': return { kind: 'month', ym: addMonths(p.ym, n) }
    case 'year': return { kind: 'year', year: p.year + n }
    case 'custom': {
      const len = toEpochDay(p.to) - toEpochDay(p.from) + 1
      return { kind: 'custom', from: addDays(p.from, len * n), to: addDays(p.to, len * n) }
    }
    case 'all': return p
  }
}

export const canShift = (p: Period) => p.kind !== 'all'

/** Serve per decidere la direzione dell'animazione quando cambi periodo. */
export function periodSortKey(p: Period): number {
  switch (p.kind) {
    case 'month': return p.ym.y * 12 + p.ym.m
    case 'year': return p.year
    case 'custom': return toEpochDay(p.from)
    case 'all': return 0
  }
}

export function periodLabel(p: Period): string {
  switch (p.kind) {
    case 'month': return Fmt.month(p.ym)
    case 'year': return String(p.year)
    case 'custom': return `${Fmt.short(p.from)} – ${Fmt.short(p.to)}`
    case 'all': return 'Tutto il periodo'
  }
}

export type TypeFilter = 'ALL' | 'INCOME' | 'EXPENSE'

export interface Filters {
  period: Period
  type: TypeFilter
  categoryIds: number[]
  accountIds: number[]
  query: string
}

export const defaultFilters = (): Filters => ({
  period: currentMonth(), type: 'ALL', categoryIds: [], accountIds: [], query: '',
})

export const activeCount = (f: Filters) =>
  [f.type !== 'ALL', f.categoryIds.length > 0, f.accountIds.length > 0, f.query.trim() !== ''].filter(Boolean).length

export function matchesNonPeriod(f: Filters, r: TxRow): boolean {
  const q = f.query.trim().toLowerCase()
  return (f.type === 'ALL' || (f.type === 'INCOME') === r.amountCents > 0) &&
    (f.categoryIds.length === 0 || f.categoryIds.includes(r.categoryId)) &&
    (f.accountIds.length === 0 || f.accountIds.includes(r.accountId)) &&
    (q === '' || r.note.toLowerCase().includes(q) || r.categoryName.toLowerCase().includes(q))
}
