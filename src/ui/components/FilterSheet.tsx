import { useState } from 'react'
import { Search } from 'lucide-react'
import { useStore } from '../store'
import { type TypeFilter, currentMonth } from '../../logic/filters'
import { firstOfMonth, lastOfMonth, today, ymOf } from '../../logic/dates'
import { BottomSheet, Chip, Dialog, Segmented, SectionLabel } from './common'
import { CategoryIcon } from '../icons'

const TYPES: TypeFilter[] = ['ALL', 'INCOME', 'EXPENSE']

export function FilterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const f = s.filters
  const up = s.updateFilters
  const [query, setQuery] = useState(f.query)
  const [range, setRange] = useState<{ from: string; to: string } | null>(null)

  const idx = { month: 0, year: 1, all: 2, custom: 3 }[f.period.kind]
  const cats = s.categories.filter((c) => f.type === 'ALL' || c.type === f.type)
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  return (
    <>
      <BottomSheet open={open} onClose={onClose}>
        <div className="stack12">
          <div className="headline-small">Filtri</div>

          <SectionLabel>Periodo</SectionLabel>
          <Segmented options={['Mese', 'Anno', 'Tutto', 'Intervallo']} selected={idx} onSelect={(i) => {
            if (i === 0) up((o) => ({ ...o, period: o.period.kind === 'month' ? o.period : currentMonth() }))
            if (i === 1) up((o) => ({ ...o, period: { kind: 'year', year: o.period.kind === 'month' ? o.period.ym.y : ymOf(today()).y } }))
            if (i === 2) up((o) => ({ ...o, period: { kind: 'all' } }))
            if (i === 3) {
              const p = f.period
              const ym = p.kind === 'month' ? p.ym : ymOf(today())
              setRange(p.kind === 'custom' ? { from: p.from, to: p.to } : { from: firstOfMonth(ym), to: lastOfMonth(ym) })
            }
          }} />

          <SectionLabel>Tipo</SectionLabel>
          <Segmented options={['Tutti', 'Entrate', 'Uscite']} selected={TYPES.indexOf(f.type)}
            onSelect={(i) => up((o) => ({ ...o, type: TYPES[i], categoryIds: [] }))} />

          <SectionLabel>Categorie</SectionLabel>
          <div className="flow">
            {cats.map((c) => (
              <Chip key={c.id} selected={f.categoryIds.includes(c.id!)}
                onClick={() => up((o) => ({ ...o, categoryIds: toggle(o.categoryIds, c.id!) }))}
                leading={<CategoryIcon icon={c.icon} color={c.color} size={20} />}>
                {c.name}
              </Chip>
            ))}
          </div>

          {s.accounts.length > 1 && (
            <>
              <SectionLabel>Portafogli</SectionLabel>
              <div className="flow">
                {s.accounts.map((a) => (
                  <Chip key={a.id} selected={f.accountIds.includes(a.id!)}
                    onClick={() => up((o) => ({ ...o, accountIds: toggle(o.accountIds, a.id!) }))}
                    leading={<CategoryIcon icon={a.icon} color={a.color} size={20} />}>
                    {a.name}
                  </Chip>
                ))}
              </div>
            </>
          )}

          <label className="field">
            <Search size={20} className="muted" />
            <input
              value={query}
              placeholder="Cerca nelle note"
              onChange={(e) => { const q = e.target.value; setQuery(q); up((o) => ({ ...o, query: q })) }}
            />
          </label>

          <div className="row center">
            <button className="text-btn" onClick={() => { setQuery(''); up((o) => ({ ...o, type: 'ALL', categoryIds: [], accountIds: [], query: '' })) }}>
              Azzera filtri
            </button>
            <span className="grow" />
            <button className="filled-btn" onClick={onClose}>Fatto</button>
          </div>
        </div>
      </BottomSheet>

      <Dialog
        open={range != null}
        onClose={() => setRange(null)}
        title="Intervallo personalizzato"
        actions={<>
          <button className="text-btn" onClick={() => setRange(null)}>Annulla</button>
          <button className="text-btn" disabled={!range?.from} onClick={() => {
            if (!range) return
            const from = range.from
            const to = range.to && range.to >= from ? range.to : from
            up((o) => ({ ...o, period: { kind: 'custom', from, to } }))
            setRange(null)
          }}>Applica</button>
        </>}
      >
        {range && (
          <div className="stack12">
            <label className="field labeled"><span>Dal</span>
              <input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            </label>
            <label className="field labeled"><span>Al</span>
              <input type="date" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            </label>
          </div>
        )}
      </Dialog>
    </>
  )
}
