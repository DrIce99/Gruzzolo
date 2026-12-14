import { db } from './db'
import { type Account, type Category, type Movement, type TxRow, type TxType, typeOf } from './model'
import { PALETTE, iconFor } from './categoryStyle'
import { type CsvRow, write as writeCsv } from '../csv/monefy'

export interface ImportResult { imported: number; skipped: number; newCategories: number }
export interface ImportAnalysis { duplicates: number; newCategories: string[] }

/** Unisce movimenti, categorie e conti in righe piatte, ordinate dalla più recente. */
export function joinRows(movs: Movement[], cats: Category[], accs: Account[]): TxRow[] {
  const cm = new Map(cats.map((c) => [c.id!, c]))
  const am = new Map(accs.map((a) => [a.id!, a]))
  const out: TxRow[] = []
  for (const m of movs) {
    const c = cm.get(m.categoryId)
    const a = am.get(m.accountId)
    if (!c || !a) continue
    out.push({
      id: m.id!, date: m.date, amountCents: m.amountCents, note: m.note,
      categoryId: c.id!, categoryName: c.name, categoryColor: c.color, categoryIcon: c.icon,
      accountId: a.id!, accountName: a.name,
    })
  }
  return out.sort((x, y) => (x.date === y.date ? y.id - x.id : x.date < y.date ? 1 : -1))
}

export async function allRows(): Promise<TxRow[]> {
  const [m, c, a] = await Promise.all([db.movements.toArray(), db.categories.toArray(), db.accounts.toArray()])
  return joinRows(m, c, a)
}

/** Al primo avvio crea le categorie standard di Monefy e il conto "Contanti". */
export async function ensureDefaults() {
  await db.transaction('rw', db.categories, db.accounts, async () => {
    if ((await db.categories.count()) === 0) {
      const expense = ['Alimentari', 'Ristorante', 'Auto', 'Trasporti', 'Casa', 'Bollette',
        'Salute', 'Igiene', 'Sport', 'Intrattenimento', 'Regali', 'Abbigliamento']
      const income = ['Stipendio', 'Risparmi', 'Depositi']
      const list: [string, TxType][] = [
        ...expense.map((n) => [n, 'EXPENSE'] as [string, TxType]),
        ...income.map((n) => [n, 'INCOME'] as [string, TxType]),
      ]
      await db.categories.bulkAdd(list.map(([name, type], i) => ({
        name, type, color: PALETTE[i % PALETTE.length], icon: iconFor(name), sortOrder: i,
      })))
    }
    if ((await db.accounts.count()) === 0) await db.accounts.add({ name: 'Contanti', currency: 'EUR' })
  })
}

export async function defaultAccountId(): Promise<number> {
  const first = await db.accounts.orderBy('id').first()
  return first?.id ?? (await db.accounts.add({ name: 'Contanti', currency: 'EUR' }))!
}

export const saveMovement = (m: Movement) => db.movements.put(m)
export const deleteMovement = (id: number) => db.movements.delete(id)

async function maxSortOrder(): Promise<number> {
  const last = await db.categories.orderBy('sortOrder').last()
  return last?.sortOrder ?? 0
}

export async function saveCategory(c: Category) {
  if (!c.id) {
    const { id: _ignored, ...rest } = c
    await db.categories.add({ ...rest, sortOrder: (await maxSortOrder()) + 1 })
  } else await db.categories.put(c)
}

/** Sposta (opzionale) i movimenti e poi elimina. Ritorna false se restano movimenti collegati. */
export function deleteCategory(id: number, moveTo: number | null): Promise<boolean> {
  return db.transaction('rw', db.categories, db.movements, async () => {
    if (moveTo != null) await db.movements.where('categoryId').equals(id).modify({ categoryId: moveTo })
    if ((await db.movements.where('categoryId').equals(id).count()) === 0) {
      await db.categories.delete(id)
      return true
    }
    return false
  })
}

// ---------- Import / Export ----------

const key = (date: string, cents: number, cat: string, note: string) =>
  JSON.stringify([date, cents, cat.trim().toLowerCase(), note.trim()])

/** Multiinsieme: lo stesso movimento può comparire legittimamente 2 volte (es. due biglietti metro). */
async function existingKeys(): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  for (const r of await allRows()) {
    const k = key(r.date, r.amountCents, r.categoryName, r.note)
    map.set(k, (map.get(k) ?? 0) + 1)
  }
  return map
}

function consume(map: Map<string, number>, k: string): boolean {
  const n = map.get(k) ?? 0
  if (n <= 0) return false
  map.set(k, n - 1)
  return true
}

const catKey = (name: string, type: TxType) => `${name.toLowerCase()}|${type}`

export async function analyze(rows: CsvRow[]): Promise<ImportAnalysis> {
  const keys = await existingKeys()
  const duplicates = rows.filter((r) => consume(keys, key(r.date, r.amountCents, r.category, r.note))).length
  const known = new Set((await db.categories.toArray()).map((c) => catKey(c.name, c.type)))
  const seen = new Set<string>()
  const newCategories: string[] = []
  for (const r of rows) {
    const n = r.category.trim()
    if (known.has(catKey(n, typeOf(r.amountCents))) || seen.has(n.toLowerCase())) continue
    seen.add(n.toLowerCase())
    newCategories.push(n)
  }
  return { duplicates, newCategories }
}

export async function importRows(rows: CsvRow[], skipDuplicates: boolean): Promise<ImportResult> {
  const keys = skipDuplicates ? await existingKeys() : new Map<string, number>()
  return db.transaction('rw', db.categories, db.accounts, db.movements, async () => {
    const cats = new Map((await db.categories.toArray()).map((c) => [catKey(c.name, c.type), c]))
    const accs = new Map((await db.accounts.toArray()).map((a) => [a.name.toLowerCase(), a]))
    let order = await maxSortOrder()
    let colorIdx = cats.size
    let newCategories = 0
    let skipped = 0
    const batch: Movement[] = []

    for (const r of rows) {
      if (skipDuplicates && consume(keys, key(r.date, r.amountCents, r.category, r.note))) { skipped++; continue }
      const type = typeOf(r.amountCents)
      const name = r.category.trim()
      let cat = cats.get(catKey(name, type))
      if (!cat) {
        newCategories++
        const c: Category = {
          name, type, color: PALETTE[colorIdx++ % PALETTE.length], icon: iconFor(name), sortOrder: ++order,
        }
        c.id = await db.categories.add(c)
        cats.set(catKey(name, type), c)
        cat = c
      }
      const accName = r.account.trim() || 'Contanti'
      let acc = accs.get(accName.toLowerCase())
      if (!acc) {
        const a: Account = { name: accName, currency: r.currency }
        a.id = await db.accounts.add(a)
        accs.set(accName.toLowerCase(), a)
        acc = a
      }
      batch.push({ date: r.date, amountCents: r.amountCents, categoryId: cat.id!, accountId: acc.id!, note: r.note })
    }
    await db.movements.bulkAdd(batch)
    return { imported: batch.length, skipped, newCategories }
  })
}

export const exportCsv = async () => writeCsv(await allRows())
