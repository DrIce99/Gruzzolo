import { useEffect, useRef, useState } from 'react'
import { ArrowDown, CalendarDays, Upload } from 'lucide-react'
import type { TxRow, TxType } from '../../data/model'
import { type ImportPreview, type MovementDraft, type TransferDraft, useStore } from '../store'
import { Fmt } from '../fmt'
import { today } from '../../logic/dates'
import { CategoryIcon } from '../icons'
import { BottomSheet, Chip, Dialog, Segmented, SectionLabel } from '../components/common'
import { NoteField } from '../components/NoteField'
import { EXPENSE, INCOME } from '../components/charts'
import type { TransferRow } from '../../logic/compute'

export type EditorMode = TxType | 'TRANSFER'
export interface EditorRequest { type: EditorMode; existing?: TxRow; transfer?: TransferRow }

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

export function TransactionEditorSheet({ req, onClose, onSave, onDelete, onSaveTransfer, onDeleteTransfer }: {
  req: EditorRequest | null; onClose: () => void
  onSave: (d: MovementDraft) => void; onDelete: (r: TxRow) => void
  onSaveTransfer: (d: TransferDraft) => void; onDeleteTransfer: (t: TransferRow) => void
}) {
  // Il contenuto resta montato durante l'animazione di chiusura
  const [last, setLast] = useState(req)
  useEffect(() => { if (req) setLast(req) }, [req])
  const r = req ?? last
  const key = r?.existing ? `m-${r.existing.id}` : r?.transfer ? `t-${r.transfer.id}` : `new-${r?.type}`
  return (
    <BottomSheet open={req != null} onClose={onClose}>
      {r && <EditorBody key={key} req={r} onSave={onSave} onDelete={onDelete}
        onSaveTransfer={onSaveTransfer} onDeleteTransfer={onDeleteTransfer} />}
    </BottomSheet>
  )
}

const MODE_LABEL: Record<EditorMode, string> = { EXPENSE: 'Uscita', INCOME: 'Entrata', TRANSFER: 'Trasferimento' }

function EditorBody({ req, onSave, onDelete, onSaveTransfer, onDeleteTransfer }: {
  req: EditorRequest
  onSave: (d: MovementDraft) => void; onDelete: (r: TxRow) => void
  onSaveTransfer: (d: TransferDraft) => void; onDeleteTransfer: (t: TransferRow) => void
}) {
  const s = useStore()
  const ex = req.existing
  const tr = req.transfer
  const canTransfer = s.accounts.length > 1
  const modes: EditorMode[] = tr ? [] : ex ? ['EXPENSE', 'INCOME'] : canTransfer ? ['EXPENSE', 'INCOME', 'TRANSFER'] : ['EXPENSE', 'INCOME']
  const [mode, setMode] = useState<EditorMode>(
    tr ? 'TRANSFER' : ex ? (ex.amountCents > 0 ? 'INCOME' : 'EXPENSE') : req.type === 'TRANSFER' && !canTransfer ? 'EXPENSE' : req.type)
  const [amount, setAmount] = useState(ex ? centsToInput(Math.abs(ex.amountCents)) : tr ? centsToInput(tr.amountCents) : '')
  const [categoryId, setCategoryId] = useState<number | null>(ex?.categoryId ?? null)
  const firstId = s.accounts[0]?.id ?? null
  const [accountId, setAccountId] = useState<number | null>(ex?.accountId ?? firstId)
  const [fromId, setFromId] = useState<number | null>(tr?.fromAccountId ?? firstId)
  const [toId, setToId] = useState<number | null>(tr?.toAccountId ?? s.accounts.find((a) => a.id !== firstId)?.id ?? null)
  const [date, setDate] = useState(ex?.date ?? tr?.date ?? today())
  const [note, setNote] = useState(ex?.note ?? tr?.note ?? '')
  const amountRef = useRef<HTMLInputElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)

  const isTransfer = mode === 'TRANSFER'
  const accent = isTransfer ? 'var(--primary)' : mode === 'INCOME' ? INCOME : EXPENSE
  const cats = isTransfer ? [] : s.categories.filter((c) => c.type === mode)
  const cents = parseUserAmount(amount)
  const valid = cents != null && (isTransfer ? fromId != null && toId != null && fromId !== toId : categoryId != null)

  useEffect(() => { if (!cats.some((c) => c.id === categoryId)) setCategoryId(null) }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (ex || tr) return
    const t = setTimeout(() => amountRef.current?.focus(), 300)
    return () => clearTimeout(t)
  }, [ex, tr])

  const openDatePicker = () => {
    const el = dateRef.current
    if (!el) return
    try { el.showPicker() } catch { el.focus(); el.click() }
  }

  const accountChips = (selected: number | null, onPick: (id: number) => void, disabled?: number | null) =>
    s.accounts.map((a) => (
      <Chip key={a.id} selected={selected === a.id} onClick={() => a.id !== disabled && onPick(a.id!)} color={a.color}
        leading={<CategoryIcon icon={a.icon} color={disabled === a.id ? 'var(--outline)' : a.color} size={22} />}>{a.name}</Chip>
    ))

  const save = () => {
    if (!valid || cents == null) return
    if (isTransfer) onSaveTransfer({ id: tr?.id, date, amountCents: cents, fromAccountId: fromId!, toAccountId: toId!, note })
    else onSave({ id: ex?.id, date, amountCents: mode === 'INCOME' ? cents : -cents, categoryId: categoryId!, accountId, note })
  }

  return (
    <div className="stack14">
      {modes.length > 1 && (
        <Segmented options={modes.map((m) => MODE_LABEL[m])} selected={Math.max(0, modes.indexOf(mode))}
          onSelect={(i) => setMode(modes[i])} />
      )}
      {tr && <div className="title-medium">Trasferimento</div>}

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

      {isTransfer ? (
        <>
          <SectionLabel>Da</SectionLabel>
          <div className="flow">{accountChips(fromId, (id) => { setFromId(id); if (id === toId) setToId(fromId) })}</div>
          <div className="row justify-center muted"><ArrowDown size={20} /></div>
          <SectionLabel>A</SectionLabel>
          <div className="flow">{accountChips(toId, (id) => { setToId(id); if (id === fromId) setFromId(toId) })}</div>
        </>
      ) : (
        <>
          <SectionLabel>Categoria</SectionLabel>
          {cats.length === 0 && <div>Crea prima una categoria nella scheda Categorie</div>}
          <div className="flow">
            {cats.map((c) => (
              <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(c.id!)} color={c.color}
                leading={<CategoryIcon icon={c.icon} color={c.color} size={22} />}>{c.name}</Chip>
            ))}
          </div>
          {s.accounts.length > 1 && (
            <>
              <SectionLabel>Portafoglio</SectionLabel>
              <div className="flow">{accountChips(accountId, setAccountId)}</div>
            </>
          )}
        </>
      )}

      <div className="flow">
        <button className="chip assist" onClick={openDatePicker}>
          <CalendarDays size={18} /><span>{Fmt.day(date)}</span>
          <input ref={dateRef} type="date" className="hidden-date" value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)} tabIndex={-1} />
        </button>
      </div>

      {isTransfer ? (
        <label className="field labeled"><span>Nota</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      ) : <NoteField value={note} onChange={setNote} type={mode} categoryId={categoryId} />}

      <div className="row center">
        {ex && <button className="text-btn danger" onClick={() => onDelete(ex)}>Elimina</button>}
        {tr && <button className="text-btn danger" onClick={() => onDeleteTransfer(tr)}>Elimina</button>}
        <span className="grow" />
        <button className="filled-btn big" style={{ background: accent }} disabled={!valid} onClick={save}>
          {ex || tr ? 'Salva' : isTransfer ? 'Trasferisci' : 'Aggiungi'}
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
