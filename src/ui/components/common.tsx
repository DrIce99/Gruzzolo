import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Inbox, SlidersHorizontal } from 'lucide-react'
import type { Slice } from '../../logic/compute'
import { type Filters, activeCount, canShift, periodLabel, periodSortKey } from '../../logic/filters'
import { Fmt } from '../fmt'
import { CategoryIcon } from '../icons'
import { useBackHandler } from '../back'

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/** Anima un numero verso il target (come animateFloatAsState). */
export function useAnimatedNumber(target: number, duration = 650, from?: number): number {
  const [value, setValue] = useState(from ?? target)
  const cur = useRef(from ?? target)
  useEffect(() => {
    const start = cur.current
    if (start === target) return
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / duration))
      cur.current = start + (target - start) * easeOut(t)
      setValue(t === 1 ? target : cur.current)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return value
}

/** Progresso 0→1 che riparte ogni volta che cambia `key` (per "srotolare" i grafici). */
export function useProgress(key: unknown, duration = 900): number {
  const [p, setP] = useState(0)
  useEffect(() => {
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / duration))
      setP(easeOut(t))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    setP(0)
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [key, duration])
  return p
}

export function AnimatedMoney({ cents, className, color, signed }: { cents: number; className?: string; color?: string; signed?: boolean }) {
  const v = useAnimatedNumber(cents)
  const shown = v === cents ? cents : Math.round(v)
  return <span className={className} style={{ color }}>{signed ? Fmt.signed(shown) : Fmt.money(shown)}</span>
}

export function Segmented({ options, selected, onSelect, className }: {
  options: string[]; selected: number; onSelect: (i: number) => void; className?: string
}) {
  return (
    <div className={`segmented ${className ?? ''}`} role="tablist">
      <span className="segmented-thumb" style={{ width: `${100 / options.length}%`, transform: `translateX(${selected * 100}%)` }} />
      {options.map((o, i) => (
        <button key={o} role="tab" aria-selected={i === selected} className={i === selected ? 'on' : ''} onClick={() => onSelect(i)}>
          {o}
        </button>
      ))}
    </div>
  )
}

export function PeriodBar({ filters, onShift, onOpenFilters }: { filters: Filters; onShift: (n: number) => void; onOpenFilters: () => void }) {
  const key = periodSortKey(filters.period)
  const prev = useRef(key)
  const dir = key >= prev.current ? 1 : -1
  useEffect(() => { prev.current = key }, [key])
  const n = activeCount(filters)
  const shiftable = canShift(filters.period)
  return (
    <div className="period-bar">
      <button className="icon-btn" disabled={!shiftable} onClick={() => onShift(-1)} aria-label="Precedente"><ChevronLeft /></button>
      <button className="period-label" onClick={onOpenFilters}>
        <span key={periodLabel(filters.period)} className={dir > 0 ? 'slide-in-right' : 'slide-in-left'}>{periodLabel(filters.period)}</span>
      </button>
      <button className="icon-btn" disabled={!shiftable} onClick={() => onShift(1)} aria-label="Successivo"><ChevronRight /></button>
      <button className="icon-btn badge-host" onClick={onOpenFilters} aria-label="Filtri">
        <SlidersHorizontal />
        {n > 0 && <span className="badge">{n}</span>}
      </button>
    </div>
  )
}

export function SliceRow({ s, total, selected, onClick }: { s: Slice; total: number; selected: boolean; onClick?: () => void }) {
  const frac = s.total / Math.max(1, total)
  const [w, setW] = useState(0)
  useEffect(() => { const r = requestAnimationFrame(() => setW(frac)); return () => cancelAnimationFrame(r) }, [frac])
  return (
    <div
      className={`slice-row ${onClick ? 'clickable' : ''}`}
      style={{ background: selected ? s.color + '24' : undefined }}
      onClick={onClick}
    >
      <CategoryIcon icon={s.icon} color={s.color} />
      <div className="grow">
        <div className="row">
          <span className="title-small grow">{s.name}</span>
          <span className="title-small">{Fmt.money(s.total)}</span>
        </div>
        <div className="progress"><span style={{ width: `${w * 100}%`, background: s.color }} /></div>
        <div className="label-small muted">{s.count} mov. · {Math.round(frac * 100)}%</div>
      </div>
    </div>
  )
}

export function EmptyHint({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty">
      <Inbox size={48} className="outline-color" />
      <div className="title-medium">{title}</div>
      <div className="body-medium muted">{body}</div>
    </div>
  )
}

export const SectionLabel = ({ children }: { children: ReactNode }) => <div className="section-label">{children}</div>

export function Chip({ selected, onClick, children, leading, color }: {
  selected: boolean; onClick: () => void; children: ReactNode; leading?: ReactNode; color?: string
}) {
  return (
    <button
      className={`chip ${selected ? 'on' : ''}`}
      onClick={onClick}
      style={selected && color ? { background: color + '33', borderColor: 'transparent' } : undefined}
    >
      {leading}
      <span>{children}</span>
    </button>
  )
}

/** Pannello che sale dal basso, chiudibile toccando fuori, col tasto Indietro o trascinando giù la maniglia. */
export function BottomSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const [drag, setDrag] = useState(0)
  const dragStart = useRef<number | null>(null)
  useBackHandler(open, onClose)

  useEffect(() => {
    if (open) {
      setMounted(true)
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(r)
    }
    setShown(false)
    const t = setTimeout(() => setMounted(false), 280)
    return () => clearTimeout(t)
  }, [open])

  if (!mounted) return null
  return createPortal(
    <div className={`scrim ${shown ? 'shown' : ''}`} onClick={onClose}>
      <div
        className="sheet"
        style={{ transform: shown ? `translateY(${drag}px)` : 'translateY(100%)', transition: dragStart.current != null ? 'none' : undefined }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sheet-handle"
          onPointerDown={(e) => { dragStart.current = e.clientY; (e.target as HTMLElement).setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { if (dragStart.current != null) setDrag(Math.max(0, e.clientY - dragStart.current)) }}
          onPointerUp={() => { const d = drag; dragStart.current = null; setDrag(0); if (d > 90) onClose() }}
          onPointerCancel={() => { dragStart.current = null; setDrag(0) }}
        ><span /></div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Dialog({ open, onClose, icon, title, children, actions }: {
  open: boolean; onClose: () => void; icon?: ReactNode; title: ReactNode; children: ReactNode; actions: ReactNode
}) {
  useBackHandler(open, onClose)
  if (!open) return null
  return createPortal(
    <div className="scrim shown dialog-scrim" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()} role="dialog">
        {icon && <div className="dialog-icon">{icon}</div>}
        <div className="dialog-title">{title}</div>
        <div className="dialog-body">{children}</div>
        <div className="dialog-actions">{actions}</div>
      </div>
    </div>,
    document.body,
  )
}

/** Barra del titolo grande che si riduce scorrendo (come LargeTopAppBar). */
export function ScreenScaffold({ title, actions, fab, children }: {
  title: string; actions?: ReactNode; fab?: (scrolled: boolean) => ReactNode; children: ReactNode
}) {
  const [scrolled, setScrolled] = useState(false)
  return (
    <div className="screen-wrap">
      <div className="screen" onScroll={(e) => setScrolled((e.target as HTMLElement).scrollTop > 40)}>
        <header className={`top-bar ${scrolled ? 'collapsed' : ''}`}>
          <span className="top-bar-small-title">{title}</span>
          <div className="top-bar-actions">{actions}</div>
        </header>
        <h1 className="large-title">{title}</h1>
        {children}
      </div>
      {fab && <div className="fab-host">{fab(scrolled)}</div>}
    </div>
  )
}
