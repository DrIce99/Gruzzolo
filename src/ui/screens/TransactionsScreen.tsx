import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowLeftRight, ArrowRight, Plus, Trash2 } from 'lucide-react'
import type { TxRow } from '../../data/model'
import type { TransferRow } from '../../logic/compute'
import { useStore } from '../store'
import { Fmt } from '../fmt'
import { CategoryIcon } from '../icons'
import { AnimatedMoney, EmptyHint, PeriodBar, ScreenScaffold } from '../components/common'
import { EXPENSE, INCOME } from '../components/charts'

type Item = { kind: 'm'; r: TxRow } | { kind: 't'; t: TransferRow }
const itemDate = (i: Item) => (i.kind === 'm' ? i.r.date : i.t.date)
const itemCents = (i: Item) => (i.kind === 'm' ? i.r.amountCents : i.t.effect)

export function TransactionsScreen({ onOpenFilters, onEdit, onEditTransfer, onAdd }: {
  onOpenFilters: () => void; onEdit: (r: TxRow) => void; onEditTransfer: (t: TransferRow) => void; onAdd: () => void
}) {
  const s = useStore()
  const groups = useMemo(() => {
    const items: Item[] = [
      ...s.rows.map((r) => ({ kind: 'm', r }) as Item),
      ...s.transferRows.map((t) => ({ kind: 't', t }) as Item),
    ]
    // più recenti prima; a parità di giorno i movimenti prima dei trasferimenti
    items.sort((a, b) => {
      const da = itemDate(a), dbb = itemDate(b)
      if (da !== dbb) return da < dbb ? 1 : -1
      if (a.kind !== b.kind) return a.kind === 'm' ? -1 : 1
      return (b.kind === 'm' ? b.r.id : b.t.id) - (a.kind === 'm' ? a.r.id : a.t.id)
    })
    const m = new Map<string, Item[]>()
    for (const i of items) { const d = itemDate(i); const l = m.get(d); if (l) l.push(i); else m.set(d, [i]) }
    return [...m.entries()]
  }, [s.rows, s.transferRows])

  const count = s.rows.length + s.transferRows.length

  return (
    <ScreenScaffold
      title="Movimenti"
      fab={(scrolled) => (
        <button className={`fab extended ${scrolled ? 'shrunk' : ''}`} onClick={onAdd}>
          <Plus /><span className="fab-text">Aggiungi</span>
        </button>
      )}
    >
      <PeriodBar filters={s.filters} onShift={s.shift} onOpenFilters={onOpenFilters} />
      <div className="row gap16 center px16 py4">
        <AnimatedMoney cents={s.income} className="title-small" color={INCOME} signed />
        <AnimatedMoney cents={-s.expense} className="title-small" color={EXPENSE} signed />
        <span className="body-small muted">{count} movimenti</span>
      </div>
      {groups.length === 0 && !s.loading && <EmptyHint title="Niente da mostrare" body="Prova a cambiare periodo o filtri" />}
      <div className="pb96">
        {groups.map(([date, list]) => (
          <section key={date}>
            <div className="day-header">
              <span className="grow">{Fmt.day(date)}</span>
              {list.some((i) => i.kind === 'm' || i.t.effect !== 0) && (
                <span className="muted">{Fmt.signed(list.reduce((a, i) => a + itemCents(i), 0))}</span>
              )}
            </div>
            {list.map((i) => i.kind === 'm' ? (
              <SwipeToDeleteRow key={`m${i.r.id}`} onDelete={() => s.deleteMovement(i.r)} onClick={() => onEdit(i.r)}>
                <MovementContent r={i.r} />
              </SwipeToDeleteRow>
            ) : (
              <SwipeToDeleteRow key={`t${i.t.id}`} onDelete={() => s.deleteTransfer(i.t)} onClick={() => onEditTransfer(i.t)}>
                <TransferContent t={i.t} />
              </SwipeToDeleteRow>
            ))}
          </section>
        ))}
      </div>
    </ScreenScaffold>
  )
}

function MovementContent({ r }: { r: TxRow }) {
  return (
    <>
      <CategoryIcon icon={r.categoryIcon} color={r.categoryColor} />
      <div className="grow min0">
        <div className="body-large ellipsis">{r.note.trim() || r.categoryName}</div>
        <div className="body-medium muted ellipsis">{r.note.trim() ? `${r.categoryName} · ${r.accountName}` : r.accountName}</div>
      </div>
      <div className="title-medium semibold" style={{ color: r.amountCents > 0 ? INCOME : 'var(--on-surface)' }}>
        {Fmt.signed(r.amountCents)}
      </div>
    </>
  )
}

function TransferContent({ t }: { t: TransferRow }) {
  // Senza filtro conti il trasferimento non cambia il saldo: mostro l'importo neutro
  const shown = t.effect !== 0 ? Fmt.signed(t.effect) : Fmt.money(t.amountCents)
  return (
    <>
      <span className="cat-icon transfer-icon" style={{ width: 40, height: 40 }}><ArrowLeftRight size={21} strokeWidth={2.2} /></span>
      <div className="grow min0">
        <div className="body-large ellipsis">{t.note.trim() || 'Trasferimento'}</div>
        <div className="body-medium muted ellipsis row center gap6">
          <span className="ellipsis">{t.fromName}</span><ArrowRight size={14} style={{ flex: 'none' }} /><span className="ellipsis">{t.toName}</span>
        </div>
      </div>
      <div className="title-medium semibold" style={{ color: t.effect > 0 ? INCOME : 'var(--on-surface-variant)' }}>{shown}</div>
    </>
  )
}

function SwipeToDeleteRow({ onDelete, onClick, children }: { onDelete: () => void; onClick: () => void; children: ReactNode }) {
  const [dx, setDx] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const start = useRef<{ x: number; y: number; w: number; moved: boolean } | null>(null)
  const threshold = (w: number) => w * 0.4
  const armed = start.current ? -dx > threshold(start.current.w) : false

  return (
    <div className={`swipe ${leaving ? 'leaving' : ''}`}>
      <div className="swipe-bg" style={{ background: armed || leaving ? EXPENSE : 'var(--surface-variant)' }}>
        <Trash2 color="#fff" />
      </div>
      <div
        className="tx-item"
        style={{
          transform: `translateX(${leaving ? '-110%' : `${dx}px`})`,
          transition: start.current?.moved ? 'none' : undefined,
        }}
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY, w: e.currentTarget.clientWidth, moved: false } }}
        onPointerMove={(e) => {
          const st = start.current
          if (!st) return
          const d = e.clientX - st.x
          if (!st.moved && Math.abs(d) > 8 && Math.abs(d) > Math.abs(e.clientY - st.y)) {
            st.moved = true
            e.currentTarget.setPointerCapture(e.pointerId)
          }
          if (st.moved) setDx(Math.min(0, d))
        }}
        onPointerUp={() => {
          const st = start.current
          start.current = null
          if (!st) return
          if (!st.moved) { setDx(0); onClick(); return }
          if (-dx > threshold(st.w)) { setLeaving(true); setTimeout(onDelete, 220) }
          else setDx(0)
        }}
        onPointerCancel={() => { start.current = null; setDx(0) }}
      >
        {children}
      </div>
    </div>
  )
}
