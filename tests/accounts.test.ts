import { describe, expect, it } from 'vitest'
import { computeStats } from '../src/logic/compute'
import { defaultFilters } from '../src/logic/filters'
import type { Account, Transfer, TxRow } from '../src/data/model'

const acc = (id: number, name: string, initialCents = 0): Account =>
  ({ id, name, currency: 'EUR', initialCents, color: '#000000', icon: 'wallet' })

const row = (id: number, date: string, amountCents: number, accountId: number): TxRow => ({
  id, date, amountCents, note: '', categoryId: 1, categoryName: 'Cat', categoryColor: '#000000', categoryIcon: 'star',
  accountId, accountName: accountId === 1 ? 'Contanti' : 'Carta',
})

const accounts = [acc(1, 'Contanti', 5000), acc(2, 'Carta', 100000)]
const rows = [row(1, '2026-12-02', -1500, 1), row(2, '2026-12-03', -20000, 2), row(3, '2026-12-01', 250000, 2)]
const transfers: Transfer[] = [{ id: 1, date: '2026-12-05', amountCents: 10000, fromAccountId: 2, toAccountId: 1, note: '' }]
const month = { kind: 'month', ym: { y: 2026, m: 12 } } as const

describe('portafogli', () => {
  it('saldi per portafoglio includono saldo iniziale e trasferimenti', () => {
    const s = computeStats(rows, { ...defaultFilters(), period: month }, accounts, transfers)
    const b = Object.fromEntries(s.accountBalances.map((x) => [x.account.name, x.balance]))
    expect(b.Contanti).toBe(5000 - 1500 + 10000)
    expect(b.Carta).toBe(100000 - 20000 + 250000 - 10000)
    expect(s.totalBalance).toBe(b.Contanti + b.Carta)
  })

  it('il trasferimento non è né entrata né uscita', () => {
    const s = computeStats(rows, { ...defaultFilters(), period: month }, accounts, transfers)
    expect(s.income).toBe(250000)
    expect(s.expense).toBe(21500)
    expect(s.transferRows).toHaveLength(1)
    expect(s.transferRows[0].effect).toBe(0)
  })

  it('con filtro su un portafoglio il trasferimento sposta il saldo', () => {
    const s = computeStats(rows, { ...defaultFilters(), period: month, accountIds: [1] }, accounts, transfers)
    expect(s.totalBalance).toBe(5000 - 1500 + 10000)
    expect(s.transferRows[0].effect).toBe(10000)
    expect(s.buckets[s.buckets.length - 1].balance).toBe(13500)
  })

  it('il filtro per categoria nasconde i trasferimenti', () => {
    const s = computeStats(rows, { ...defaultFilters(), period: month, categoryIds: [1] }, accounts, transfers)
    expect(s.transferRows).toHaveLength(0)
  })
})
