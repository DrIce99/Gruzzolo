import type { Account, Transfer, TxRow } from '../data/model'
import { Fmt } from '../ui/fmt'
import { type IsoDate, addDays, addMonths, firstOfMonth, maxDate, minDate, parts, today, ymOf } from './dates'
import { type DateRange, type Filters, inRange, matchesNonPeriod, periodRange, rangeDays } from './filters'

export interface Slice { categoryId: number; name: string; color: string; icon: string; total: number; count: number }
export interface Bucket { label: string; title: string; start: IsoDate; income: number; expense: number; balance: number }

/** Trasferimento pronto per la UI, con nomi/colori dei due portafogli. */
export interface TransferRow extends Transfer {
  id: number
  fromName: string
  toName: string
  fromColor: string
  toColor: string
  /** effetto sul saldo dei portafogli selezionati nei filtri (0 se nessun filtro conti) */
  effect: number
}

export interface AccountBalance { account: Account; balance: number }

export interface Stats {
  rows: TxRow[] // già filtrate
  transferRows: TransferRow[] // già filtrati (vuoto se il filtro tipo/categoria li esclude)
  income: number
  expense: number // positivo
  totalBalance: number // saldo di sempre dei portafogli selezionati (saldi iniziali e trasferimenti inclusi)
  accountBalances: AccountBalance[]
  expenseSlices: Slice[]
  incomeSlices: Slice[]
  buckets: Bucket[]
  dailyBuckets: boolean
  usage: Map<number, number>
  accountUsage: Map<number, number>
  rangeDays: number
}

const sum = (rows: TxRow[]) => rows.reduce((s, r) => s + r.amountCents, 0)

/** Effetto di un trasferimento sull'insieme di portafogli `sel` (vuoto = tutti → sempre 0). */
export function transferEffect(t: Transfer, sel: number[]): number {
  if (sel.length === 0) return 0
  const inSel = (id: number) => sel.includes(id)
  return (inSel(t.toAccountId) ? t.amountCents : 0) - (inSel(t.fromAccountId) ? t.amountCents : 0)
}

export function accountBalances(accounts: Account[], rows: TxRow[], transfers: Transfer[]): AccountBalance[] {
  const bal = new Map<number, number>(accounts.map((a) => [a.id!, a.initialCents ?? 0]))
  const add = (id: number, v: number) => { if (bal.has(id)) bal.set(id, bal.get(id)! + v) }
  for (const r of rows) add(r.accountId, r.amountCents)
  for (const t of transfers) { add(t.fromAccountId, -t.amountCents); add(t.toAccountId, t.amountCents) }
  return accounts.map((a) => ({ account: a, balance: bal.get(a.id!)! }))
}

export function joinTransfers(transfers: Transfer[], accounts: Account[], sel: number[]): TransferRow[] {
  const am = new Map(accounts.map((a) => [a.id!, a]))
  const out: TransferRow[] = []
  for (const t of transfers) {
    const f = am.get(t.fromAccountId), to = am.get(t.toAccountId)
    if (!f || !to) continue
    out.push({ ...t, id: t.id!, fromName: f.name, toName: to.name, fromColor: f.color, toColor: to.color, effect: transferEffect(t, sel) })
  }
  return out.sort((x, y) => (x.date === y.date ? y.id - x.id : x.date < y.date ? 1 : -1))
}

export function computeStats(all: TxRow[], f: Filters, accounts: Account[] = [], transfers: Transfer[] = []): Stats {
  const range = periodRange(f.period, all)
  const base = all.filter((r) => matchesNonPeriod(f, r))
  const rows = base.filter((r) => inRange(r.date, range))
  const sel = f.accountIds
  const inSel = (id: number) => sel.length === 0 || sel.includes(id)
  // Saldi iniziali e trasferimenti hanno senso solo se non si filtra per tipo/categoria/testo
  const pure = f.type === 'ALL' && f.categoryIds.length === 0 && f.query.trim() === ''
  const tRows = joinTransfers(transfers, accounts, sel)
  const q = f.query.trim().toLowerCase()
  const visibleTransfers = f.type === 'ALL' && f.categoryIds.length === 0
    ? tRows.filter((t) => inRange(t.date, range) && (inSel(t.fromAccountId) || inSel(t.toAccountId)) &&
      (q === '' || t.note.toLowerCase().includes(q) || t.fromName.toLowerCase().includes(q) || t.toName.toLowerCase().includes(q)))
    : []
  const initials = accounts.filter((a) => inSel(a.id!)).reduce((s, a) => s + (a.initialCents ?? 0), 0)

  const opening = sum(base.filter((r) => r.date < range.start)) +
    (pure ? initials + tRows.filter((t) => t.date < range.start).reduce((s, t) => s + t.effect, 0) : 0)
  const daily = rangeDays(range) <= 62
  const effEnd = maxDate(minDate(today(), range.end), range.start)
  const incomeRows = rows.filter((r) => r.amountCents > 0)
  const expenseRows = rows.filter((r) => r.amountCents < 0)
  const usage = new Map<number, number>()
  const accountUsage = new Map<number, number>()
  const bump = (m: Map<number, number>, k: number) => m.set(k, (m.get(k) ?? 0) + 1)
  for (const r of all) { bump(usage, r.categoryId); bump(accountUsage, r.accountId) }
  for (const t of transfers) { bump(accountUsage, t.fromAccountId); bump(accountUsage, t.toAccountId) }

  return {
    rows,
    transferRows: visibleTransfers,
    income: sum(incomeRows),
    expense: -sum(expenseRows) || 0,
    totalBalance: sum(all.filter((r) => inSel(r.accountId))) + initials + tRows.reduce((s, t) => s + t.effect, 0),
    accountBalances: accountBalances(accounts, all, transfers),
    expenseSlices: slices(expenseRows),
    incomeSlices: slices(incomeRows),
    buckets: buckets(rows, opening, range, daily, pure ? tRows.filter((t) => t.effect !== 0 && inRange(t.date, range)) : []),
    dailyBuckets: daily,
    usage,
    accountUsage,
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

function buckets(rows: TxRow[], opening: number, r: DateRange, daily: boolean, transfers: TransferRow[]): Bucket[] {
  const keyOf = (d: IsoDate) => (daily ? d : firstOfMonth(ymOf(d)))
  const grouped = new Map<IsoDate, TxRow[]>()
  for (const row of rows) {
    const k = keyOf(row.date)
    const l = grouped.get(k)
    if (l) l.push(row); else grouped.set(k, [row])
  }
  const moved = new Map<IsoDate, number>()
  for (const t of transfers) { const k = keyOf(t.date); moved.set(k, (moved.get(k) ?? 0) + t.effect) }
  const out: Bucket[] = []
  let running = opening
  let cur = keyOf(r.start)
  // limite di sicurezza: "Tutto il periodo" con anni di dati usa comunque i mesi
  for (let guard = 0; cur <= r.end && guard < 5000; guard++) {
    const g = grouped.get(cur) ?? []
    const inc = sum(g.filter((x) => x.amountCents > 0))
    const exp = -sum(g.filter((x) => x.amountCents < 0)) || 0
    running += inc - exp + (moved.get(cur) ?? 0)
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
