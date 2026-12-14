import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Upload } from 'lucide-react'
import type { TxRow, TxType } from '../../data/model'
import { type ImportPreview, type MovementDraft, useStore } from '../store'
import { Fmt } from '../fmt'
import { today } from '../../logic/dates'
import { CategoryIcon } from '../icons'
import { BottomSheet, Chip, Dialog, Segmented, SectionLabel } from '../components/common'
import { EXPENSE, INCOME } from '../components/charts'

export interface EditorRequest { type: TxType; existing?: TxRow }

/** Importo inserito dall'utente → centesimi (positivo), oppure null se non valido. */
export function parseUserAmount(s: string): number | null {
  const m = /^(\d+)(?:[.,](\d{0,2}))?$/.exec(s.trim())
  if (!m) return null
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'))
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null
}

const centsToInput = (c: number) => {
  const int = Math.floor(c / 100), fr = c % 100
  return fr === 0 ? String(int) : `${int},${String(fr).padStart(2, '0').replace(/0$/, '')}`
}

export function TransactionEditorSheet({ req, onClose, onSave, onDelete }: {
  req: EditorRequest | null; onClose: () => void; onSave: (d: MovementDraft) => void; onDelete: (r: TxRow) => void
}) {
  // Il contenuto resta montato durante l'animazione di chiusura
  const [last, setLast] = useState(req)
  useEffect(() => { if (req) setLast(req) }, [req])
  const r = req ?? last
  return (
    <BottomSheet open={req != null} onClose={onClose}>
      {r && <EditorBody key={r.existing?.id ?? `new-${r.type}`} req={r} onSave={onSave} onDelete={onDelete} />}
    </BottomSheet>
  )
}

function EditorBody({ req, onSave, onDelete }: { req: EditorRequest; onSave: (d: MovementDraft) => void; onDelete: (r: TxRow) => void }) {
  const s = useStore()
  const ex = req.existing
  const [type, setType] = useState<TxType>(ex ? (ex.amountCents > 0 ? 'INCOME' : 'EXPENSE') : req.type)
  const [amount, setAmount] = useState(ex ? centsToInput(Math.abs(ex.amountCents)) : '')
  const [categoryId, setCategoryId] = useState<number | null>(ex?.categoryId ?? null)
  const [accountId, setAccountId] = useState<number | null>(ex?.accountId ?? s.accounts[0]?.id ?? null)
  const [date, setDate] = useState(ex?.date ?? today())
  const [note, setNote] = useState(ex?.note ?? '')
  const amountRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)

  const accent = type === 'INCOME' ? INCOME : EXPENSE
  const cats = s.categories.filter((c) => c.type === type)
  const cents = parseUserAmount(amount)

  useEffect(() => { if (!cats.some((c) => c.id === categoryId)) setCategoryId(null) }, [type]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ex) return
    const t = setTimeout(() => amountRef.current?.focus(), 300)
    return () => clearTimeout(t)
  }, [ex])

  const openDatePicker = () => {
    const el = dateRef.current
    if (!el) return
    try { el.showPicker() } catch { el.focus(); el.click() }
  }

  return (
    <div className="stack14">
      <Segmented options={['Uscita', 'Entrata']} selected={type === 'EXPENSE' ? 0 : 1}
        onSelect={(i) => setType(i === 0 ? 'EXPENSE' : 'INCOME')} />

      <label className={`amount-field ${amount && cents == null ? 'error' : ''}`} style={{ color: accent }}>
        <span>€</span>
        <input
          ref={amountRef}
          inputMode="decimal"
          placeholder="0,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
        />
      </label>

      <SectionLabel>Categoria</SectionLabel>
      {cats.length === 0 && <div>Crea prima una categoria nella scheda Categorie</div>}
      <div className="flow">
        {cats.map((c) => (
          <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(c.id!)} color={c.color}
            leading={<CategoryIcon icon={c.icon} color={c.color} size={22} />}>{c.name}</Chip>
        ))}
      </div>

      <div className="flow">
        <button className="chip assist" onClick={openDatePicker}>
          <CalendarDays size={18} /><span>{Fmt.day(date)}</span>
          <input ref={dateRef} type="date" className="hidden-date" value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)} tabIndex={-1} />
        </button>
        {s.accounts.length > 1 && s.accounts.map((a) => (
          <Chip key={a.id} selected={accountId === a.id} onClick={() => setAccountId(a.id!)}>{a.name}</Chip>
        ))}
      </div>

      <label className="field labeled"><span>Nota</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>

      <div className="row center">
        {ex && <button className="text-btn danger" onClick={() => onDelete(ex)}>Elimina</button>}
        <span className="grow" />
        <button
          className="filled-btn big"
          style={{ background: accent }}
          disabled={cents == null || categoryId == null}
          onClick={() => {
            if (cents == null || categoryId == null) return
            onSave({ id: ex?.id, date, amountCents: type === 'INCOME' ? cents : -cents, categoryId, accountId, note })
          }}
        >
          {ex ? 'Salva' : 'Aggiungi'}
        </button>
      </div>
    </div>
  )
}

export function ImportDialog({ p, onConfirm, onDismiss }: { p: ImportPreview; onConfirm: (skip: boolean) => void; onDismiss: () => void }) {
  const [skip, setSkip] = useState(p.duplicates > 0)
  return (
    <Dialog
      open
      onClose={onDismiss}
      icon={<Upload />}
      title="Importa da CSV"
      actions={<>
        <button className="text-btn" onClick={onDismiss}>Annulla</button>
        <button className="filled-btn" onClick={() => onConfirm(skip)}>Importa</button>
      </>}
    >
      <div className="stack6">
        <InfoLine label="Movimenti" value={String(p.rows.length)} />
        <InfoLine label="Periodo" value={`${Fmt.short(p.from)} – ${Fmt.short(p.to)}`} />
        <InfoLine label="Entrate" value={Fmt.money(p.income)} />
        <InfoLine label="Uscite" value={Fmt.money(p.expense)} />
        {p.newCategories.length > 0 && <div className="body-small">Nuove categorie: {p.newCategories.join(', ')}</div>}
        {p.errors.length > 0 && (
          <div className="body-small error-text pre">{p.errors.length} righe ignorate:{'\n'}{p.errors.slice(0, 3).join('\n')}</div>
        )}
        {p.duplicates > 0 && (
          <label className="row center gap8 check-row">
            <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
            <span>Salta {p.duplicates} movimenti già presenti</span>
          </label>
        )}
      </div>
    </Dialog>
  )
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="row">
      <span className="grow muted">{label}</span>
      <span className="title-small">{value}</span>
    </div>
  )
}
