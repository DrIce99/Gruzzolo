import { type IsoDate, type YearMonth, parts } from '../logic/dates'

const currency = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
const WEEKDAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato']

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const Fmt = {
  money: (cents: number) => currency.format(cents / 100),
  signed: (cents: number) => (cents > 0 ? '+' : '') + currency.format(cents / 100),
  month: (ym: YearMonth) => `${cap(MONTHS[ym.m - 1])} ${ym.y}`,
  monthShort: (ym: YearMonth) => `${MONTHS_SHORT[ym.m - 1]} ${String(ym.y).slice(2)}`,
  day: (d: IsoDate) => {
    const p = parts(d)
    const wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()
    return cap(`${WEEKDAYS[wd]} ${p.d} ${MONTHS[p.m - 1]}`)
  },
  short: (d: IsoDate) => {
    const p = parts(d)
    return `${p.d} ${MONTHS_SHORT[p.m - 1]} ${String(p.y).slice(2)}`
  },
}
