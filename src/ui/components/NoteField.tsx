import { useId, useMemo, useState } from 'react'
import type { TxType } from '../../data/model'
import { buildNoteIndex, suggestNotes } from '../../logic/suggest'
import { useBackHandler } from '../back'
import { CategoryIcon } from '../icons'
import { useStore } from '../store'

/**
 * Campo nota con autocompletamento dalle note già registrate.
 * L'elenco si apre verso l'alto: sotto al campo c'è la tastiera del telefono.
 */
export function NoteField({ value, onChange, type, categoryId }: {
  value: string; onChange: (v: string) => void; type: TxType; categoryId: number | null
}) {
  const s = useStore()
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const index = useMemo(() => buildNoteIndex(s.allRows, type), [s.allRows, type])
  const items = useMemo(() => (open ? suggestNotes(index, value, categoryId) : []), [open, index, value, categoryId])
  const shown = items.length > 0
  const close = () => { setOpen(false); setActive(-1) }
  useBackHandler(shown, close)

  const pick = (text: string) => { onChange(text); close() }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!shown) return
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((a) => (a < 0 ? (step > 0 ? 0 : items.length - 1) : (a + step + items.length) % items.length))
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      pick(items[active].text)
    } else if (e.key === 'Escape') close()
  }

  return (
    <div className="note-host">
      <label className="field labeled"><span>Nota</span>
        <input
          value={value}
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1) }}
          onFocus={() => setOpen(true)}
          onBlur={close}
          onKeyDown={onKeyDown}
        />
      </label>
      {shown && (
        // preventDefault: toccando una voce il campo non perde il focus (e la tastiera resta aperta)
        <div className="suggest" id={listId} role="listbox" aria-label="Note già usate" onMouseDown={(e) => e.preventDefault()}>
          {items.map((n, i) => {
            const c = s.categories.find((x) => x.id === n.categoryId)
            return (
              <button key={n.key} id={`${listId}-${i}`} type="button" role="option" aria-selected={i === active} tabIndex={-1}
                className={i === active ? 'on' : ''} onClick={() => pick(n.text)}>
                {c && <CategoryIcon icon={c.icon} color={c.color} size={24} />}
                <span className="ellipsis grow">{n.text}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
