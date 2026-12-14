import type { TxRow } from '../data/model'
import { Fmt } from '../ui/fmt'
import { type IsoDate, addDays, addMonths, firstOfMonth, maxDate, minDate, parts, today, ymOf } from './dates'
import { type DateRange, type Filters, inRange, matchesNonPeriod, periodRange, rangeDays } from './filters'

export interface Slice { categoryId: number; name: string; color: string; icon: string; total: number; count: number }
export interface Bucket { label: string; title: string; start: IsoDate; income: number; expense: number; balance: number }

export interface Stats {
  rows: TxRow[] // già filtrate
  income: number
  expense: number // positivo
  totalBalance: number // saldo di sempre
  expenseSlices: Slice[]
  incomeSlices: Slice[]
  buckets: Bucket[]
  dailyBuckets: boolean
  usage: Map<number, number>
  rangeDays: number
}

const sum = (rows: TxRow[]) => rows.reduce((s, r) => s + r.amountCents, 0)

export function computeStats(all: TxRow[], f: Filters): Stats {
  const range = periodRange(f.period, all)
  const base = all.filter((r) => matchesNonPeriod(f, r))
  const rows = base.filter((r) => inRange(r.date, range))
  const opening = sum(base.filter((r) => r.date < range.start))
  const daily = rangeDays(range) <= 62
  const effEnd = maxDate(minDate(today(), range.end), range.start)
  const incomeRows = rows.filter((r) => r.amountCents > 0)
  const expenseRows = rows.filter((r) => r.amountCents < 0)
  const usage = new Map<number, number>()
  for (const r of all) usage.set(r.categoryId, (usage.get(r.categoryId) ?? 0) + 1)

  return {
    rows,
    income: sum(incomeRows),
    expense: -sum(expenseRows) || 0,
    totalBalance: sum(all.filter((r) => f.accountIds.length === 0 || f.accountIds.includes(r.accountId))),
    expenseSlices: slices(expenseRows),
    incomeSlices: slices(incomeRows),
    buckets: buckets(rows, opening, range, daily),
    dailyBuckets: daily,
    usage,
    rangeDays: Math.max(1, rangeDays({ start: range.start, end: effEnd })),
  }
}

function slices(rows: TxRow[]): Slice[] {
  const map = new Map<number, Slice>()
  for (const r of rows) {
    const s = map.get(r.categoryId) ??
      { categoryId: r.categoryId, name: r.categoryName, color: r.categoryColor, icon: r.categoryIcon, total: 0, count: 0 }
    s.total += Math.abs(r.amountCents)
    s.count++
    map.set(r.categoryId, s)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

function buckets(rows: TxRow[], opening: number, r: DateRange, daily: boolean): Bucket[] {
  const keyOf = (d: IsoDate) => (daily ? d : firstOfMonth(ymOf(d)))
  const grouped = new Map<IsoDate, TxRow[]>()
  for (const row of rows) {
    const k = keyOf(row.date)
    const l = grouped.get(k)
    if (l) l.push(row); else grouped.set(k, [row])
  }
  const out: Bucket[] = []
  let running = opening
  let cur = keyOf(r.start)
  // limite di sicurezza: "Tutto il periodo" con anni di dati usa comunque i mesi
  for (let guard = 0; cur <= r.end && guard < 5000; guard++) {
    const g = grouped.get(cur) ?? []
    const inc = sum(g.filter((x) => x.amountCents > 0))
    const exp = -sum(g.filter((x) => x.amountCents < 0)) || 0
    running += inc - exp
    const ym = ymOf(cur)
    out.push({
      label: daily ? String(parts(cur).d) : Fmt.monthShort(ym),
      title: daily ? Fmt.day(cur) : Fmt.month(ym),
      start: cur, income: inc, expense: exp, balance: running,
    })
    cur = daily ? addDays(cur, 1) : firstOfMonth(addMonths(ym, 1))
  }
  return out
}
