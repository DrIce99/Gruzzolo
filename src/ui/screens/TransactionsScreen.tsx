import { useMemo, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { TxRow } from '../../data/model'
import { useStore } from '../store'
import { Fmt } from '../fmt'
import { CategoryIcon } from '../icons'
import { AnimatedMoney, EmptyHint, PeriodBar, ScreenScaffold } from '../components/common'
import { EXPENSE, INCOME } from '../components/charts'

export function TransactionsScreen({ onOpenFilters, onEdit, onAdd }: {
  onOpenFilters: () => void; onEdit: (r: TxRow) => void; onAdd: () => void
}) {
  const s = useStore()
  const groups = useMemo(() => {
    const m = new Map<string, TxRow[]>()
    for (const r of s.rows) { const l = m.get(r.date); if (l) l.push(r); else m.set(r.date, [r]) }
    return [...m.entries()]
  }, [s.rows])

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
        <span className="body-small muted">{s.rows.length} movimenti</span>
      </div>
      {groups.length === 0 && !s.loading && <EmptyHint title="Niente da mostrare" body="Prova a cambiare periodo o filtri" />}
      <div className="pb96">
        {groups.map(([date, list]) => (
          <section key={date}>
            <div className="day-header">
              <span className="grow">{Fmt.day(date)}</span>
              <span className="muted">{Fmt.signed(list.reduce((a, r) => a + r.amountCents, 0))}</span>
            </div>
            {list.map((r) => <SwipeToDeleteRow key={r.id} r={r} onDelete={() => s.deleteMovement(r)} onClick={() => onEdit(r)} />)}
          </section>
        ))}
      </div>
    </ScreenScaffold>
  )
}

function SwipeToDeleteRow({ r, onDelete, onClick }: { r: TxRow; onDelete: () => void; onClick: () => void }) {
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
        <CategoryIcon icon={r.categoryIcon} color={r.categoryColor} />
        <div className="grow min0">
          <div className="body-large ellipsis">{r.note.trim() || r.categoryName}</div>
          <div className="body-medium muted ellipsis">{r.note.trim() ? `${r.categoryName} · ${r.accountName}` : r.accountName}</div>
        </div>
        <div className="title-medium semibold" style={{ color: r.amountCents > 0 ? INCOME : 'var(--on-surface)' }}>
          {Fmt.signed(r.amountCents)}
        </div>
      </div>
    </div>
  )
}
