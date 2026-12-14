import { describe, expect, it } from 'vitest'
import { HEADER, centsToPlain, parse, parseAmountCents, write } from '../src/csv/monefy'
import { parseUserAmount } from '../src/ui/screens/Editors'

describe('MonefyCsv', () => {
  it('importi', () => {
    expect(parseAmountCents('2.5')).toBe(250)
    expect(parseAmountCents('-37.9')).toBe(-3790)
    expect(parseAmountCents('1.798')).toBe(179800)
    expect(parseAmountCents('-2.410')).toBe(-241000)
    expect(parseAmountCents('-937.56')).toBe(-93756)
    expect(parseAmountCents('12,4')).toBe(1240)
    expect(parseAmountCents('1.234,56')).toBe(123456)
    expect(parseAmountCents('0.0051')).toBe(1)
  })

  it('descrizioni tra virgolette e vuote', () => {
    const csv = HEADER + '\n' +
      '18/06/2026,Contanti,Ristorante,-5,EUR,-5,EUR,"Panino Salamina (torneo) (debito Loda 2,50)"\n' +
      '25/11/2024,Contanti,Regali,-7,EUR,-7,EUR,\n'
    const r = parse(csv)
    expect(r.rows).toHaveLength(2)
    expect(r.rows[0].note).toBe('Panino Salamina (torneo) (debito Loda 2,50)')
    expect(r.rows[0].date).toBe('2026-06-18')
    expect(r.rows[1].note).toBe('')
    expect(r.rows[0].amountCents).toBe(-500)
  })

  it('export reimportabile', () => {
    const out = write([{ id: 1, date: '2026-01-05', amountCents: 179800, note: 'a, "b"', categoryId: 1, categoryName: 'Stipendio',
      categoryColor: '#000', categoryIcon: 'work', accountId: 1, accountName: 'Contanti' }])
    const back = parse(out).rows[0]
    expect(back.amountCents).toBe(179800)
    expect(back.note).toBe('a, "b"')
    expect(centsToPlain(-3790)).toBe('-37.9')
  })

  it('importo inserito a mano', () => {
    expect(parseUserAmount('12,5')).toBe(1250)
    expect(parseUserAmount('0')).toBeNull()
    expect(parseUserAmount('1,234')).toBeNull()
  })
})
