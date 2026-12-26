import type { TxRow, TxType } from '../data/model'
import { typeOf } from '../data/model'
import type { IsoDate } from './dates'

/** Una nota già usata, con quante volte e in quali categorie compare. */
export interface NoteEntry {
  /** come è stata scritta l'ultima volta */
  text: string
  key: string
  count: number
  lastDate: IsoDate
  /** categoria dell'uso più recente (per l'icona nell'elenco) */
  categoryId: number
  byCategory: Map<number, number>
}

/** Minuscole, senza accenti e con spazi singoli: "Caffè  Bar" e "caffe bar" sono la stessa nota. */
export const foldNote = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Raccoglie le note distinte delle entrate o delle uscite. `rows` va passato dal più recente (come fa joinRows). */
export function buildNoteIndex(rows: TxRow[], type: TxType): NoteEntry[] {
  const map = new Map<string, NoteEntry>()
  for (const r of rows) {
    if (typeOf(r.amountCents) !== type) continue
    const key = foldNote(r.note)
    if (!key) continue
    let e = map.get(key)
    if (!e) {
      e = { text: r.note.trim(), key, count: 0, lastDate: r.date, categoryId: r.categoryId, byCategory: new Map() }
      map.set(key, e)
    }
    e.count++
    e.byCategory.set(r.categoryId, (e.byCategory.get(r.categoryId) ?? 0) + 1)
  }
  return [...map.values()]
}

/** 0 = inizia così, 1 = una parola inizia così, 2 = lo contiene (da 2 lettere in su), -1 = non c'entra */
function matchRank(key: string, q: string): number {
  if (key.startsWith(q)) return 0
  if (key.includes(' ' + q)) return 1
  return q.length > 1 && key.includes(q) ? 2 : -1
}

/**
 * Suggerimenti per il testo scritto finora. Prima quelli usati nella categoria scelta, poi per
 * quanto somigliano, quante volte sono stati usati e quanto sono recenti.
 * A campo vuoto propone le note più usate (solo della categoria, se ce n'è una scelta).
 */
export function suggestNotes(index: NoteEntry[], text: string, categoryId: number | null, limit = 4): NoteEntry[] {
  const q = foldNote(text)
  const inCat = (e: NoteEntry) => (categoryId == null ? 0 : e.byCategory.get(categoryId) ?? 0)
  return index
    .map((e) => ({ e, rank: matchRank(e.key, q), cat: inCat(e) }))
    .filter((x) => x.rank >= 0 && x.e.text !== text.trim() && (q !== '' || categoryId == null || x.cat > 0))
    .sort((a, b) =>
      Number(b.cat > 0) - Number(a.cat > 0) ||
      a.rank - b.rank ||
      b.cat - a.cat ||
      b.e.count - a.e.count ||
      (a.e.lastDate < b.e.lastDate ? 1 : a.e.lastDate > b.e.lastDate ? -1 : 0) ||
      a.e.key.localeCompare(b.e.key, 'it'))
    .slice(0, limit)
    .map((x) => x.e)
}
