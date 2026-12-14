import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import type { Category, TxType } from '../../data/model'
import { PALETTE } from '../../data/categoryStyle'
import { useStore } from '../store'
import { CATEGORY_ICONS, CategoryIcon } from '../icons'
import { Chip, Dialog, ScreenScaffold, Segmented, SectionLabel } from '../components/common'

export function CategoriesScreen() {
  const s = useStore()
  const [tab, setTab] = useState(0)
  const [prevTab, setPrevTab] = useState(0)
  const [editing, setEditing] = useState<Category | null>(null)
  const [creating, setCreating] = useState(false)
  const type: TxType = tab === 0 ? 'EXPENSE' : 'INCOME'
  const list = s.categories.filter((c) => c.type === type)
  const ed = editing

  return (
    <ScreenScaffold
      title="Categorie"
      fab={() => <button className="fab extended" onClick={() => setCreating(true)}><Plus /><span className="fab-text">Nuova</span></button>}
    >
      <Segmented className="mx16" options={['Uscite', 'Entrate']} selected={tab} onSelect={(i) => { setPrevTab(tab); setTab(i) }} />
      <div key={tab} className={`cat-grid ${tab >= prevTab ? 'slide-in-right' : 'slide-in-left'}`}>
        {list.map((c) => (
          <button key={c.id} className="card elevated cat-card" onClick={() => setEditing(c)}>
            <CategoryIcon icon={c.icon} color={c.color} size={48} />
            <span className="label-large clamp2">{c.name}</span>
            <span className="label-small muted">{s.usage.get(c.id!) ?? 0} mov.</span>
          </button>
        ))}
      </div>

      {(creating || ed) && (
        <CategoryEditorDialog
          key={ed?.id ?? 'new'}
          initial={ed}
          defaultType={type}
          usage={ed ? s.usage.get(ed.id!) ?? 0 : 0}
          others={s.categories.filter((c) => c.type === (ed?.type ?? type) && c.id !== ed?.id)}
          onSave={(c) => { s.saveCategory(c); setCreating(false); setEditing(null) }}
          onDelete={(moveTo) => { if (ed) s.deleteCategory(ed.id!, moveTo); setEditing(null) }}
          onDismiss={() => { setCreating(false); setEditing(null) }}
        />
      )}
    </ScreenScaffold>
  )
}

function CategoryEditorDialog({ initial, defaultType, usage, others, onSave, onDelete, onDismiss }: {
  initial: Category | null; defaultType: TxType; usage: number; others: Category[]
  onSave: (c: Category) => void; onDelete: (moveTo: number | null) => void; onDismiss: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [type, setType] = useState<TxType>(initial?.type ?? defaultType)
  const [color, setColor] = useState(initial?.color ?? PALETTE[Math.floor(Math.random() * PALETTE.length)])
  const [icon, setIcon] = useState(initial?.icon ?? 'star')
  const [deleting, setDeleting] = useState(false)
  const [moveTo, setMoveTo] = useState<number | null>(null)

  return (
    <Dialog
      open
      onClose={() => (deleting ? setDeleting(false) : onDismiss())}
      title={deleting ? 'Elimina categoria' : initial ? 'Modifica categoria' : 'Nuova categoria'}
      actions={deleting ? (
        <>
          <button className="text-btn" onClick={() => setDeleting(false)}>Annulla</button>
          <button className="text-btn danger" disabled={!(usage === 0 || moveTo != null)} onClick={() => onDelete(moveTo)}>Elimina</button>
        </>
      ) : (
        <>
          {initial && <button className="text-btn danger" onClick={() => setDeleting(true)}>Elimina</button>}
          <span className="grow" />
          <button className="text-btn" onClick={onDismiss}>Annulla</button>
          <button className="text-btn" disabled={!name.trim()} onClick={() => {
            const base: Category = initial ?? { name: '', type, color, icon, sortOrder: 0 }
            onSave({ ...base, name: name.trim(), type, color, icon })
          }}>Salva</button>
        </>
      )}
    >
      <div key={String(deleting)} className="fade-in">
        {deleting ? (
          <div className="stack8">
            {usage === 0 ? <p>"{name}" non ha movimenti e verrà eliminata.</p>
              : others.length === 0 ? <p>Ci sono {usage} movimenti in "{name}". Crea prima un'altra categoria dello stesso tipo in cui spostarli.</p>
                : (
                  <>
                    <p>Ci sono {usage} movimenti in "{name}". Dove li sposto?</p>
                    <div className="flow">
                      {others.map((o) => (
                        <Chip key={o.id} selected={moveTo === o.id} onClick={() => setMoveTo(o.id!)}
                          leading={<CategoryIcon icon={o.icon} color={o.color} size={20} />}>{o.name}</Chip>
                      ))}
                    </div>
                  </>
                )}
          </div>
        ) : (
          <div className="stack12">
            <div className="row justify-center"><CategoryIcon icon={icon} color={color} size={64} /></div>
            <label className="field labeled"><span>Nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoFocus={!initial} />
            </label>
            {!initial && (
              <Segmented options={['Uscita', 'Entrata']} selected={type === 'EXPENSE' ? 0 : 1}
                onSelect={(i) => setType(i === 0 ? 'EXPENSE' : 'INCOME')} />
            )}
            <SectionLabel>Colore</SectionLabel>
            <div className="flow gap8">
              {PALETTE.map((c) => (
                <button key={c} className="swatch" style={{ background: c }} onClick={() => setColor(c)} aria-label={c}>
                  {c === color && <Check size={18} color="#fff" />}
                </button>
              ))}
            </div>
            <SectionLabel>Icona</SectionLabel>
            <div className="flow gap0">
              {Object.entries(CATEGORY_ICONS).map(([k, I]) => (
                <button key={k} className={`icon-btn ${k === icon ? 'icon-on' : ''}`} onClick={() => setIcon(k)} aria-label={k}
                  style={k === icon ? { color, background: color + '22' } : undefined}>
                  <I size={22} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
