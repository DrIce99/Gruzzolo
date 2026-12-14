import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { type Account, newAccount } from '../../data/model'
import { PALETTE } from '../../data/categoryStyle'
import { useStore } from '../store'
import { Fmt } from '../fmt'
import { CATEGORY_ICONS, CategoryIcon } from '../icons'
import { Chip, Dialog, SectionLabel } from '../components/common'
import { parseUserAmount } from './Editors'

const ACCOUNT_ICONS = ['wallet', 'card', 'bank', 'savings', 'phone', 'work', 'home', 'flight', 'gift', 'star'] as const

/** Saldo inserito dall'utente, può essere negativo o zero. Vuoto = 0. */
export function parseSignedAmount(s: string): number | null {
  const t = s.trim()
  if (t === '' || t === '-') return 0
  const neg = t.startsWith('-')
  const body = neg ? t.slice(1) : t
  if (/^0+(?:[.,]0*)?$/.test(body)) return 0
  const c = parseUserAmount(body)
  return c == null ? null : neg ? -c : c
}

const centsToSignedInput = (c: number) => {
  if (c === 0) return ''
  const a = Math.abs(c), int = Math.floor(a / 100), fr = a % 100
  return (c < 0 ? '-' : '') + (fr === 0 ? String(int) : `${int},${String(fr).padStart(2, '0')}`)
}

/** Striscia orizzontale con un riquadro per portafoglio (saldo attuale) e il pulsante "Nuovo". */
export function WalletStrip() {
  const s = useStore()
  const [editing, setEditing] = useState<Account | null>(null)
  const [creating, setCreating] = useState(false)
  const ed = editing

  return (
    <>
      <div className="row center px16 mt8">
        <span className="title-small grow">Portafogli</span>
      </div>
      <div className="wallet-strip">
        {s.accountBalances.map(({ account: a, balance }) => (
          <button key={a.id} className={`card elevated wallet-card ${s.filters.accountIds.includes(a.id!) ? 'on' : ''}`}
            onClick={() => setEditing(a)}>
            <CategoryIcon icon={a.icon} color={a.color} size={32} />
            <span className="label-large ellipsis">{a.name}</span>
            <span className="title-medium semibold" style={{ color: balance < 0 ? 'var(--expense)' : undefined }}>
              {Fmt.money(balance)}
            </span>
          </button>
        ))}
        <button className="card wallet-card add" onClick={() => setCreating(true)}>
          <Plus />
          <span className="label-large">Nuovo</span>
        </button>
      </div>

      {(creating || ed) && (
        <AccountEditorDialog
          key={ed?.id ?? 'new'}
          initial={ed}
          usage={ed ? s.accountUsage.get(ed.id!) ?? 0 : 0}
          others={s.accounts.filter((a) => a.id !== ed?.id)}
          onSave={(a) => { s.saveAccount(a); setCreating(false); setEditing(null) }}
          onDelete={(moveTo) => { if (ed) s.deleteAccount(ed.id!, moveTo); setEditing(null) }}
          onDismiss={() => { setCreating(false); setEditing(null) }}
        />
      )}
    </>
  )
}

function AccountEditorDialog({ initial, usage, others, onSave, onDelete, onDismiss }: {
  initial: Account | null; usage: number; others: Account[]
  onSave: (a: Account) => void; onDelete: (moveTo: number | null) => void; onDismiss: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? PALETTE[Math.floor(Math.random() * PALETTE.length)])
  const [icon, setIcon] = useState(initial?.icon ?? 'wallet')
  const [start, setStart] = useState(centsToSignedInput(initial?.initialCents ?? 0))
  const [deleting, setDeleting] = useState(false)
  const [moveTo, setMoveTo] = useState<number | null>(null)
  const startCents = parseSignedAmount(start)
  const canDelete = others.length > 0

  return (
    <Dialog
      open
      onClose={() => (deleting ? setDeleting(false) : onDismiss())}
      title={deleting ? 'Elimina portafoglio' : initial ? 'Modifica portafoglio' : 'Nuovo portafoglio'}
      actions={deleting ? (
        <>
          <button className="text-btn" onClick={() => setDeleting(false)}>Annulla</button>
          <button className="text-btn danger" disabled={!canDelete || !(usage === 0 || moveTo != null)} onClick={() => onDelete(moveTo)}>Elimina</button>
        </>
      ) : (
        <>
          {initial && <button className="text-btn danger" onClick={() => setDeleting(true)}>Elimina</button>}
          <span className="grow" />
          <button className="text-btn" onClick={onDismiss}>Annulla</button>
          <button className="text-btn" disabled={!name.trim() || startCents == null} onClick={() => {
            const base: Account = initial ?? newAccount('')
            onSave({ ...base, name: name.trim(), color, icon, initialCents: startCents ?? 0 })
          }}>Salva</button>
        </>
      )}
    >
      <div key={String(deleting)} className="fade-in">
        {deleting ? (
          <div className="stack8">
            {!canDelete ? <p>È l'unico portafoglio: creane prima un altro.</p>
              : usage === 0 ? <p>"{name}" non ha movimenti e verrà eliminato.</p>
                : (
                  <>
                    <p>Ci sono {usage} movimenti e trasferimenti in "{name}". Dove li sposto?</p>
                    <div className="flow">
                      {others.map((o) => (
                        <Chip key={o.id} selected={moveTo === o.id} onClick={() => setMoveTo(o.id!)}
                          leading={<CategoryIcon icon={o.icon} color={o.color} size={20} />}>{o.name}</Chip>
                      ))}
                    </div>
                    <p className="body-small muted">I trasferimenti tra "{name}" e il portafoglio scelto verranno eliminati.</p>
                  </>
                )}
          </div>
        ) : (
          <div className="stack12">
            <div className="row justify-center"><CategoryIcon icon={icon} color={color} size={64} /></div>
            <label className="field labeled"><span>Nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoFocus={!initial} placeholder="es. Carta" />
            </label>
            <label className={`field labeled ${startCents == null ? 'error' : ''}`}><span>Saldo iniziale (€)</span>
              <input inputMode="decimal" value={start} placeholder="0,00"
                onChange={(e) => setStart(e.target.value.replace(/[^\d.,-]/g, ''))} />
            </label>
            <div className="body-small muted">Quanto c'era nel portafoglio prima del primo movimento registrato. Usa il segno meno per un debito.</div>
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
              {ACCOUNT_ICONS.map((k) => {
                const I = CATEGORY_ICONS[k]
                return (
                  <button key={k} className={`icon-btn ${k === icon ? 'icon-on' : ''}`} onClick={() => setIcon(k)} aria-label={k}
                    style={k === icon ? { color, background: color + '22' } : undefined}>
                    <I size={22} />
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
