import { describe, expect, it } from 'vitest'
import { buildNoteIndex, suggestNotes } from '../src/logic/suggest'
import type { TxRow } from '../src/data/model'

let id = 0
const row = (date: string, amountCents: number, note: string, categoryId = 1): TxRow => ({
  id: ++id, date, amountCents, note, categoryId, categoryName: 'Cat', categoryColor: '#000000', categoryIcon: 'star',
  accountId: 1, accountName: 'Contanti',
})

// dal più recente, come in joinRows
const rows = [
  row('2026-12-20', -300, 'Caffè', 2),
  row('2026-12-19', -4500, 'Spesa Esselunga', 1),
  row('2026-12-18', -200, 'caffe ', 2),
  row('2026-12-17', -900, 'Pausa caffè', 2),
  row('2026-12-16', -3000, 'Esselunga', 1),
  row('2026-12-15', 150000, 'Stipendio dicembre', 3),
  row('2026-12-14', -100, '   ', 1),
  row('2026-12-13', -3000, 'Esselunga', 1),
  row('2026-12-12', -7000, 'Essenza regalo', 4),
]
const out = buildNoteIndex(rows, 'EXPENSE')
const texts = (q: string, cat: number | null = null, n?: number) => suggestNotes(out, q, cat, n).map((x) => x.text)

describe('suggerimenti nota', () => {
  it('unisce maiuscole, accenti e spazi tenendo la grafia più recente; ignora le note vuote', () => {
    expect(out.find((e) => e.key === 'caffe')).toMatchObject({ text: 'Caffè', count: 2 })
    expect(out).toHaveLength(5)
  })
  it('tiene separate entrate e uscite', () => {
    expect(texts('stip')).toEqual([])
    expect(suggestNotes(buildNoteIndex(rows, 'INCOME'), 'stip', null).map((x) => x.text)).toEqual(['Stipendio dicembre'])
  })
  it('prima chi inizia così, poi le altre parole; a parità la più usata', () => {
    expect(texts('ess')).toEqual(['Esselunga', 'Essenza regalo', 'Spesa Esselunga'])
    expect(texts('CAFFÈ')).toEqual(['Caffè', 'Pausa caffè'])
  })
  it('la categoria scelta passa davanti', () => {
    expect(texts('ess', 4)[0]).toBe('Essenza regalo')
  })
  it('a campo vuoto propone le più usate, solo della categoria scelta', () => {
    expect(texts('', null, 2)).toEqual(['Caffè', 'Esselunga'])
    expect(texts('', 4)).toEqual(['Essenza regalo'])
    expect(texts('', 99)).toEqual([])
  })
  it('con una sola lettera guarda solo gli inizi di parola', () => {
    expect(texts('p')).toEqual(['Pausa caffè'])
    expect(texts('lunga')).toEqual(['Esselunga', 'Spesa Esselunga'])
  })
  it('non ripropone il testo già scritto uguale', () => {
    expect(texts('Esselunga')).toEqual(['Spesa Esselunga'])
  })
})
