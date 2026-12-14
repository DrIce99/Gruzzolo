import type { IsoDate } from '../logic/dates'

export type TxType = 'INCOME' | 'EXPENSE'

export const typeOf = (cents: number): TxType => (cents >= 0 ? 'INCOME' : 'EXPENSE')

export interface Category {
  id?: number
  name: string
  type: TxType
  color: string // #RRGGBB
  icon: string // chiave in CATEGORY_ICONS
  sortOrder: number
}

export interface Account {
  id?: number
  name: string
  currency: string
  /** saldo di partenza in centesimi (può essere negativo, es. carta di credito) */
  initialCents: number
  color: string
  icon: string
}

export const DEFAULT_ACCOUNT_COLOR = '#46A758'

export const newAccount = (name: string, currency = 'EUR'): Account => ({
  name, currency: currency || 'EUR', initialCents: 0, color: DEFAULT_ACCOUNT_COLOR, icon: 'wallet',
})

/** Spostamento di denaro tra due portafogli: non è né entrata né uscita. */
export interface Transfer {
  id?: number
  date: IsoDate
  /** sempre positivo */
  amountCents: number
  fromAccountId: number
  toAccountId: number
  note: string
}

export interface Movement {
  id?: number
  date: IsoDate
  /** con segno: > 0 entrata, < 0 uscita. Centesimi interi = niente errori di arrotondamento */
  amountCents: number
  categoryId: number
  accountId: number
  note: string
}

/** Riga "piatta" pronta per la UI (movimento + categoria + conto). */
export interface TxRow {
  id: number
  date: IsoDate
  amountCents: number
  note: string
  categoryId: number
  categoryName: string
  categoryColor: string
  categoryIcon: string
  accountId: number
  accountName: string
}

export const toMovement = (r: TxRow): Movement => ({
  id: r.id, date: r.date, amountCents: r.amountCents, categoryId: r.categoryId, accountId: r.accountId, note: r.note,
})
