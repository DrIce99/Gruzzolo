import type { TxRow } from '../data/model'
import { iso, type IsoDate } from '../logic/dates'

/**
 * Formato Monefy:
 * date,account,category,amount,currency,converted amount,currency,description
 * - date: dd/MM/yyyy
 * - "currency" compare due volte → si lavora per posizione
 * - importi con punto decimale ("37.9") ma migliaia anch'esse col punto ("1.798" = 1798)
 * - descrizioni con virgole tra virgolette
 */
export interface CsvRow {
  date: IsoDate
  account: string
  category: string
  amountCents: number
  currency: string
  note: string
}
export interface ParseResult { rows: CsvRow[]; errors: string[] }

export const HEADER = 'date,account,category,amount,currency,converted amount,currency,description'

function parseDate(s: string): IsoDate {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  if (!m) throw new Error(`data non valida "${s}"`)
  const d = +m[1], mo = +m[2], y = +m[3]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) throw new Error(`data non valida "${s}"`)
  return iso(y, mo, d)
}

export function parse(input: string): ParseResult {
  const text = input.replace(/^﻿/, '')
  const records = splitRecords(text)
  if (records.length === 0) return { rows: [], errors: ['File vuoto'] }

  const h = records[0].map((x) => x.trim().toLowerCase())
  const iDate = h.indexOf('date')
  const iAccount = h.indexOf('account')
  const iCategory = h.indexOf('category')
  const iAmount = h.indexOf('amount')
  const iConverted = h.indexOf('converted amount')
  const iCurrency = h.lastIndexOf('currency') // valuta dell'importo convertito
  const iDesc = h.indexOf('description')
  if (iDate < 0 || iCategory < 0 || iAmount < 0)
    return { rows: [], errors: ['Intestazione non riconosciuta (servono date, category, amount)'] }

  const rows: CsvRow[] = []
  const errors: string[] = []
  const get = (f: string[], i: number) => (i >= 0 && i < f.length ? f[i] : undefined)

  records.slice(1).forEach((f, idx) => {
    try {
      const conv = get(f, iConverted)
      const raw = conv && conv.trim() ? conv : get(f, iAmount)
      if (raw === undefined) throw new Error('importo mancante')
      const category = (get(f, iCategory) ?? '').trim()
      if (!category) throw new Error('categoria vuota')
      rows.push({
        date: parseDate(get(f, iDate) ?? ''),
        account: (get(f, iAccount) ?? '').trim() || 'Contanti',
        category,
        amountCents: parseAmountCents(raw),
        currency: (get(f, iCurrency) ?? '').trim() || 'EUR',
        note: (get(f, iDesc) ?? '').trim(),
      })
    } catch (e) {
      errors.push(`Riga ${idx + 2}: ${(e as Error).message}`)
    }
  })
  return { rows, errors }
}

/** "2.5"→250, "-37.9"→-3790, "1.798"→179800, "-2.410"→-241000, "12,40"→1240 */
export function parseAmountCents(raw: string): number {
  let s = raw.trim().replace(/[  ]/g, '')
  const neg = s.startsWith('-')
  s = s.replace(/^[-+]/, '')
  const count = (c: string) => s.split(c).length - 1
  const dots = count('.')
  const commas = count(',')
  const decimalsAfter = (c: string) => s.length - s.lastIndexOf(c) - 1
  let normalized: string
  if (dots > 0 && commas > 0) {
    normalized = s.lastIndexOf(',') > s.lastIndexOf('.')
      ? s.replace(/\./g, '').replace(',', '.')
      : s.replace(/,/g, '')
  } else if (commas === 1 && decimalsAfter(',') !== 3) {
    normalized = s.replace(',', '.')
  } else if (commas > 0) {
    normalized = s.replace(/,/g, '')
  } else if (dots > 1) {
    const last = s.slice(s.lastIndexOf('.') + 1)
    normalized = last.length === 3
      ? s.replace(/\./g, '')
      : s.slice(0, s.lastIndexOf('.')).replace(/\./g, '') + '.' + last
  } else if (dots === 1 && decimalsAfter('.') === 3) {
    // un solo punto seguito da esattamente 3 cifre = separatore migliaia (stile Monefy)
    normalized = s.replace('.', '')
  } else {
    normalized = s
  }
  const m = /^(\d*)(?:\.(\d*))?$/.exec(normalized)
  if (!m || (m[1] === '' && !m[2])) throw new Error(`importo non valido "${raw}"`)
  // Aritmetica su interi: niente float. Arrotondamento HALF_UP sulla terza cifra decimale.
  const intPart = m[1] || '0'
  const frac = (m[2] ?? '').padEnd(3, '0')
  let cents = Number(intPart) * 100 + Number(frac.slice(0, 2))
  if (Number(frac[2]) >= 5) cents += 1
  if (!Number.isSafeInteger(cents)) throw new Error(`importo troppo grande "${raw}"`)
  return neg ? -cents : cents
}

export function centsToPlain(cents: number): string {
  const neg = cents < 0
  const a = Math.abs(cents)
  const int = Math.floor(a / 100)
  const fr = a % 100
  const frac = fr === 0 ? '' : '.' + String(fr).padStart(2, '0').replace(/0$/, '')
  return (neg ? '-' : '') + int + frac
}

const outDate = (d: IsoDate) => { const [y, m, day] = d.split('-'); return `${day}/${m}/${y}` }

export function write(rows: TxRow[]): string {
  const lines = [HEADER]
  ;[...rows]
    .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1))
    .forEach((r) => {
      // export senza separatore migliaia: non ambiguo e reimportabile
      const amt = centsToPlain(r.amountCents)
      lines.push([outDate(r.date), r.accountName, r.categoryName, amt, 'EUR', amt, 'EUR', r.note].map(esc).join(','))
    })
  return lines.join('\n') + '\n'
}

const esc = (v: string) => (/[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v)

/** Parser RFC 4180: gestisce virgolette, "" escapate, CRLF e a capo dentro i campi. */
function splitRecords(text: string): string[][] {
  const out: string[][] = []
  let row: string[] = []
  let sb = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes && c === '"' && text[i + 1] === '"') { sb += '"'; i++ }
    else if (c === '"') inQuotes = !inQuotes
    else if (!inQuotes && c === ',') { row.push(sb); sb = '' }
    else if (!inQuotes && (c === '\n' || c === '\r')) {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(sb); sb = ''
      out.push(row); row = []
    } else sb += c
  }
  if (sb.length > 0 || row.length > 0) { row.push(sb); out.push(row) }
  return out.filter((r) => r.some((x) => x.trim() !== ''))
}
