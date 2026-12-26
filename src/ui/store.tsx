import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../data/db'
import type { Account, Category, Movement, Transfer, TxRow } from '../data/model'
import { toMovement } from '../data/model'
import * as repo from '../data/repo'
import { type CsvRow, parse as parseCsv } from '../csv/monefy'
import { computeStats, type Stats, type TransferRow } from '../logic/compute'
import { type Filters, defaultFilters, shiftPeriod } from '../logic/filters'
import { type IsoDate, today, ymOf } from '../logic/dates'
import { saveCsv } from '../native/platform'

export interface UiMessage { id: number; text: string; action?: string; onAction?: () => void }
export interface ImportPreview {
  rows: CsvRow[]; errors: string[]; newCategories: string[]
  from: IsoDate; to: IsoDate; duplicates: number; income: number; expense: number
}
export interface MovementDraft {
  id?: number; date: IsoDate; amountCents: number; categoryId: number; accountId: number | null; note: string
}
export interface TransferDraft {
  id?: number; date: IsoDate; amountCents: number; fromAccountId: number; toAccountId: number; note: string
}

interface Store extends Stats {
  loading: boolean
  filters: Filters
  categories: Category[]
  accounts: Account[]
  /** tutti i movimenti, senza filtri, dal più recente */
  allRows: TxRow[]
  importPreview: ImportPreview | null
  message: UiMessage | null
  updateFilters: (f: (old: Filters) => Filters) => void
  shift: (n: number) => void
  saveMovement: (d: MovementDraft) => void
  deleteMovement: (r: TxRow) => void
  saveTransfer: (d: TransferDraft) => void
  deleteTransfer: (t: TransferRow) => void
  saveAccount: (a: Account) => void
  deleteAccount: (id: number, moveTo: number | null) => void
  saveCategory: (c: Category) => void
  deleteCategory: (id: number, moveTo: number | null) => void
  prepareImport: (text: string) => void
  confirmImport: (skipDuplicates: boolean) => void
  cancelImport: () => void
  exportCsv: () => void
  dismissMessage: () => void
}

const Ctx = createContext<Store | null>(null)

export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider mancante')
  return s
}

const EMPTY: never[] = []

export function StoreProvider({ children }: { children: ReactNode }) {
  const movements = useLiveQuery(() => db.movements.toArray())
  const categories = useLiveQuery(() => db.categories.toArray())
  const accounts = useLiveQuery(() => db.accounts.orderBy('name').toArray())
  const transfers = useLiveQuery(() => db.transfers.toArray())
  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [importPreview, setPreview] = useState<ImportPreview | null>(null)
  const [message, setMessage] = useState<UiMessage | null>(null)
  const msgId = useRef(0)

  const msg = useCallback((text: string, action?: string, onAction?: () => void) => {
    setMessage({ id: ++msgId.current, text, action, onAction })
  }, [])

  /** Come launchSafe: ogni errore diventa uno snackbar. */
  const safe = useCallback((block: () => Promise<unknown>) => {
    block().catch((e: unknown) => {
      const err = e as { name?: string; message?: string; inner?: { name?: string } }
      if (err?.name === 'ConstraintError' || err?.inner?.name === 'ConstraintError') msg('Esiste già un elemento con questo nome')
      else msg(`Errore: ${err?.message ?? String(e)}`)
    })
  }, [msg])

  useEffect(() => { safe(repo.ensureDefaults) }, [safe])

  const sortedCats = useMemo(() => {
    if (!categories) return EMPTY as Category[]
    return [...categories].sort((a, b) =>
      a.type !== b.type ? (a.type === 'EXPENSE' ? -1 : 1)
        : a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'it', { sensitivity: 'base' }))
  }, [categories])

  const all = useMemo(
    () => (movements && categories && accounts ? repo.joinRows(movements, categories, accounts) : (EMPTY as TxRow[])),
    [movements, categories, accounts],
  )
  const stats = useMemo(() => computeStats(all, filters, accounts ?? [], transfers ?? []), [all, filters, accounts, transfers])

  const store: Store = {
    ...stats,
    loading: !movements || !categories || !accounts || !transfers,
    filters,
    categories: sortedCats,
    accounts: accounts ?? (EMPTY as Account[]),
    allRows: all,
    importPreview,
    message,
    updateFilters: (f) => setFilters(f),
    shift: (n) => setFilters((f) => ({ ...f, period: shiftPeriod(f.period, n) })),

    saveMovement: (d) => safe(async () => {
      const accountId = d.accountId ?? (await repo.defaultAccountId())
      const m: Movement = { date: d.date, amountCents: d.amountCents, categoryId: d.categoryId, accountId, note: d.note.trim() }
      if (d.id) m.id = d.id
      await repo.saveMovement(m)
    }),
    deleteMovement: (r) => safe(async () => {
      await repo.deleteMovement(r.id)
      msg('Movimento eliminato', 'Annulla', () => safe(() => repo.saveMovement(toMovement(r))))
    }),

    saveTransfer: (d) => safe(async () => {
      if (d.fromAccountId === d.toAccountId) { msg('Scegli due portafogli diversi'); return }
      const t: Transfer = { date: d.date, amountCents: d.amountCents, fromAccountId: d.fromAccountId, toAccountId: d.toAccountId, note: d.note.trim() }
      if (d.id) t.id = d.id
      await repo.saveTransfer(t)
    }),
    deleteTransfer: (r) => safe(async () => {
      await repo.deleteTransfer(r.id)
      const t: Transfer = { id: r.id, date: r.date, amountCents: r.amountCents, fromAccountId: r.fromAccountId, toAccountId: r.toAccountId, note: r.note }
      msg('Trasferimento eliminato', 'Annulla', () => safe(() => repo.saveTransfer(t)))
    }),

    saveAccount: (a) => safe(() => repo.saveAccount({ ...a, name: a.name.trim() })),
    deleteAccount: (id, moveTo) => safe(async () => {
      const ok = await repo.deleteAccount(id, moveTo)
      if (ok) setFilters((f) => ({ ...f, accountIds: f.accountIds.filter((x) => x !== id) }))
      msg(ok ? 'Portafoglio eliminato' : 'Il portafoglio ha ancora dei movimenti')
    }),

    saveCategory: (c) => safe(() => repo.saveCategory(c)),
    deleteCategory: (id, moveTo) => safe(async () => {
      msg((await repo.deleteCategory(id, moveTo)) ? 'Categoria eliminata' : 'La categoria ha ancora dei movimenti')
    }),

    prepareImport: (text) => safe(async () => {
      const parsed = parseCsv(text)
      if (parsed.rows.length === 0) { msg(`Nessun movimento valido. ${parsed.errors[0] ?? ''}`); return }
      const a = await repo.analyze(parsed.rows)
      let from = parsed.rows[0].date, to = from
      let income = 0, expense = 0
      for (const r of parsed.rows) {
        if (r.date < from) from = r.date
        if (r.date > to) to = r.date
        if (r.amountCents > 0) income += r.amountCents; else expense -= r.amountCents
      }
      setPreview({ rows: parsed.rows, errors: parsed.errors, newCategories: a.newCategories, from, to, duplicates: a.duplicates, income, expense })
    }),
    confirmImport: (skip) => {
      const p = importPreview
      if (!p) return
      setPreview(null)
      safe(async () => {
        const r = await repo.importRows(p.rows, skip)
        setFilters((f) => ({ ...f, period: { kind: 'month', ym: ymOf(p.to) } }))
        let t = `Importati ${r.imported} movimenti`
        if (r.skipped > 0) t += `, ${r.skipped} duplicati saltati`
        if (r.newCategories > 0) t += `, ${r.newCategories} nuove categorie`
        msg(t)
      })
    },
    cancelImport: () => setPreview(null),
    exportCsv: () => safe(async () => {
      const [y, m, d] = today().split('-')
      const how = await saveCsv(`Gruzzolo.Data.${d}-${m}-${y.slice(2)}.csv`, await repo.exportCsv())
      if (how === 'downloaded') msg('Esportazione completata')
    }),
    dismissMessage: () => setMessage(null),
  }

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
