/**
 * Date "civili" senza fuso orario: in tutta l'app una data è una stringa ISO "YYYY-MM-DD"
 * (si ordina alfabeticamente) e i calcoli passano dai giorni dall'epoca (come LocalDate.toEpochDay).
 */
export type IsoDate = string

const DAY_MS = 86_400_000

export function toEpochDay(d: IsoDate): number {
  const [y, m, day] = d.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, day) / DAY_MS)
}

export function fromEpochDay(n: number): IsoDate {
  return new Date(n * DAY_MS).toISOString().slice(0, 10)
}

export function iso(y: number, m: number, d: number): IsoDate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function today(): IsoDate {
  const n = new Date()
  return iso(n.getFullYear(), n.getMonth() + 1, n.getDate())
}

export const parts = (d: IsoDate) => {
  const [y, m, day] = d.split('-').map(Number)
  return { y, m, d: day }
}

export const addDays = (d: IsoDate, n: number) => fromEpochDay(toEpochDay(d) + n)

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/** Anno-mese: m 1..12 */
export interface YearMonth { y: number; m: number }

export function addMonths(ym: YearMonth, n: number): YearMonth {
  const idx = ym.y * 12 + (ym.m - 1) + n
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 }
}

export const ymOf = (d: IsoDate): YearMonth => { const p = parts(d); return { y: p.y, m: p.m } }
export const firstOfMonth = (ym: YearMonth) => iso(ym.y, ym.m, 1)
export const lastOfMonth = (ym: YearMonth) => iso(ym.y, ym.m, daysInMonth(ym.y, ym.m))

export const minDate = (a: IsoDate, b: IsoDate) => (a < b ? a : b)
export const maxDate = (a: IsoDate, b: IsoDate) => (a > b ? a : b)
