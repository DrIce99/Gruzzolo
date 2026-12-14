import Dexie, { type EntityTable } from 'dexie'
import { type Account, type Category, type Movement, type Transfer, DEFAULT_ACCOUNT_COLOR } from './model'

/** IndexedDB (dentro la WebView di Capacitor i dati restano sul telefono, anche offline). */
export class GruzzoloDb extends Dexie {
  categories!: EntityTable<Category, 'id'>
  accounts!: EntityTable<Account, 'id'>
  movements!: EntityTable<Movement, 'id'>
  transfers!: EntityTable<Transfer, 'id'>

  constructor(name = 'gruzzolo') {
    super(name)
    this.version(1).stores({
      // [name+type] unico come l'indice di Room
      categories: '++id, &[name+type], type, sortOrder',
      accounts: '++id, &name',
      movements: '++id, date, categoryId, accountId',
    })
    // v2: portafogli con saldo iniziale/colore/icona + trasferimenti
    this.version(2).stores({
      transfers: '++id, date, fromAccountId, toAccountId',
    }).upgrade((tx) => tx.table('accounts').toCollection().modify((a: Partial<Account>) => {
      a.initialCents ??= 0
      a.color ??= DEFAULT_ACCOUNT_COLOR
      a.icon ??= 'wallet'
    }))
  }
}

export const db = new GruzzoloDb()
