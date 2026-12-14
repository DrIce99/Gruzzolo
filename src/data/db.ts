import Dexie, { type EntityTable } from 'dexie'
import type { Account, Category, Movement } from './model'

/** IndexedDB (dentro la WebView di Capacitor i dati restano sul telefono, anche offline). */
export class GruzzoloDb extends Dexie {
  categories!: EntityTable<Category, 'id'>
  accounts!: EntityTable<Account, 'id'>
  movements!: EntityTable<Movement, 'id'>

  constructor(name = 'gruzzolo') {
    super(name)
    this.version(1).stores({
      // [name+type] unico come l'indice di Room
      categories: '++id, &[name+type], type, sortOrder',
      accounts: '++id, &name',
      movements: '++id, date, categoryId, accountId',
    })
  }
}

export const db = new GruzzoloDb()
