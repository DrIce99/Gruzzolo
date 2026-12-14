import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Bucket, Slice } from '../../logic/compute'
import { Fmt } from '../fmt'
import { AnimatedMoney, useProgress } from './common'

export const INCOME = 'var(--income)'
export const EXPENSE = 'var(--expense)'

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

const bucketsKey = (b: Bucket[]) => b.map((x) => `${x.start}:${x.income}:${x.expense}:${x.balance}`).join()

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const rad = (a: number) => ((a - 90) * Math.PI) / 180
  // un arco di 360° esatti non si disegna: lo spezzo in due metà
  if (a1 - a0 >= 359.99) return arcPath(cx, cy, r, a0, a0 + 180) + ' ' + arcPath(cx, cy, r, a0 + 180, a1 - 0.01)
  const x0 = cx + r * Math.cos(rad(a0)), y0 = cy + r * Math.sin(rad(a0))
  const x1 = cx + r * Math.cos(rad(a1)), y1 = cy + r * Math.sin(rad(a1))
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`
}

/** Ciambella stile Monefy: si "srotola" all'apertura, la fetta toccata si ingrossa con un rimbalzo. */
export function DonutChart({ slices, selectedId, onSelect, children }: {
  slices: Slice[]; selectedId: number | null; onSelect: (id: number | null) => void; children?: ReactNode
}) {
  const total = Math.max(1, slices.reduce((s, x) => s + x.total, 0))
  const sweep = useProgress(slices.map((s) => `${s.categoryId}:${s.total}`).join(), 900)
  const base = 17
  const r = 100 - (base * 1.4) / 2
  const gap = slices.length > 1 ? 1.2 : 0
  let start = 0

  return (
    <div className="donut" onClick={() => onSelect(null)}>
      <svg viewBox="0 0 200 200">
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--surface-variant)" strokeWidth={base} />
        {slices.map((s) => {
          const full = (s.total / total) * 360 * sweep
          const a0 = start + gap / 2
          const a1 = a0 + Math.max(0.1, full - gap)
          start += full
          const sel = s.categoryId === selectedId
          const dim = selectedId != null && !sel
          return (
            <path
              key={s.categoryId}
              d={arcPath(100, 100, r, a0, a1)}
              fill="none"
              stroke={s.color}
              className="donut-slice"
              style={{ strokeWidth: sel ? base * 1.4 : base, opacity: dim ? 0.4 : 1 }}
              onClick={(e) => { e.stopPropagation(); onSelect(sel ? null : s.categoryId) }}
            />
          )
        })}
      </svg>
      <div className="donut-center">{children}</div>
    </div>
  )
}

/** Barre affiancate entrate/uscite. Tocca una colonna per vedere i valori. */
export function IncomeExpenseBars({ buckets }: { buckets: Bucket[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const dataKey = bucketsKey(buckets)
  const progress = useProgress(dataKey, 700)
  const [selected, setSelected] = useState<number | null>(null)
  useEffect(() => setSelected(null), [dataKey])
  const H = 200, labelH = 20, h = H - labelH
  const max = Math.max(1, ...buckets.map((b) => Math.max(b.income, b.expense)))
  const n = buckets.length
  const slot = n ? W / n : 0
  const barW = Math.min(14, Math.max(2, slot * 0.34))
  const step = Math.max(1, Math.ceil(n / 7))
  const sel = selected != null ? buckets[selected] : undefined

  return (
    <div>
      <div ref={ref} className="chart-box">
        {W > 0 && n > 0 && (
          <svg width={W} height={H}>
            {[1, 2, 3].map((k) => (
              <line key={k} x1={0} x2={W} y1={(h * k) / 4} y2={(h * k) / 4} stroke="var(--outline-variant)" strokeDasharray="4 4" />
            ))}
            {buckets.map((b, i) => {
              const cx = slot * i + slot / 2
              const alpha = selected == null || selected === i ? 1 : 0.3
              const hi = h * (b.income / max) * progress
              const he = h * (b.expense / max) * progress
              return (
                <g key={b.start} opacity={alpha} style={{ transition: 'opacity .2s' }}>
                  {hi > 0 && <rect x={cx - barW - 1} y={h - hi} width={barW} height={hi} rx={barW / 2} fill={INCOME} />}
                  {he > 0 && <rect x={cx + 1} y={h - he} width={barW} height={he} rx={barW / 2} fill={EXPENSE} />}
                  {i % step === 0 && <text x={cx} y={h + 15} textAnchor="middle" className="chart-label">{b.label}</text>}
                  <rect x={slot * i} y={0} width={slot} height={H} fill="transparent"
                    onClick={() => setSelected(selected === i ? null : i)} />
                </g>
              )
            })}
          </svg>
        )}
      </div>
      <div className="chart-caption">
        {sel ? (
          <div key={sel.start} className="fade-in">
            <div className="label-large">{sel.title}</div>
            <div className="body-medium">
              +{Fmt.money(sel.income)}&nbsp;&nbsp; −{Fmt.money(sel.expense)}&nbsp;&nbsp; netto {Fmt.signed(sel.income - sel.expense)}
            </div>
          </div>
        ) : (
          <div className="row gap16 fade-in">
            <LegendDot color={INCOME} label="Entrate" />
            <LegendDot color={EXPENSE} label="Uscite" />
          </div>
        )}
      </div>
    </div>
  )
}

/** Linea morbida del saldo con gradiente. Trascina per esplorare. */
export function BalanceLine({ buckets }: { buckets: Bucket[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const dataKey = bucketsKey(buckets)
  const progress = useProgress(dataKey, 1100)
  const [sel, setSel] = useState<number | null>(null)
  const drag = useRef<{ moved: boolean } | null>(null)
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '')
  useEffect(() => setSel(null), [dataKey])

  const n = buckets.length
  const H = 180, padY = 12, h = H - padY * 2
  const idx = (x: number) => (n <= 1 ? 0 : Math.min(n - 1, Math.max(0, Math.round((x / W) * (n - 1)))))
  const shown = (sel != null ? buckets[sel] : undefined) ?? buckets[n - 1]

  const values = buckets.map((b) => b.balance)
  const minV = n ? Math.min(...values) : 0
  const maxV = n ? Math.max(...values) : 0
  const span = Math.max(1, maxV - minV)
  const x = (i: number) => (n === 1 ? W / 2 : (W * i) / (n - 1))
  const y = (v: number) => padY + h - ((v - minV) / span) * h

  let line = ''
  if (n > 0 && W > 0) {
    line = `M ${x(0)} ${y(values[0])}`
    for (let i = 1; i < n; i++) {
      const px = x(i - 1), py = y(values[i - 1]), cx = (px + x(i)) / 2
      line += ` C ${cx} ${py}, ${cx} ${y(values[i])}, ${x(i)} ${y(values[i])}`
    }
  }
  const fill = line && `${line} L ${x(n - 1)} ${H} L ${x(0)} ${H} Z`
  const localX = (e: React.PointerEvent) => e.clientX - (e.currentTarget as HTMLElement).getBoundingClientRect().left

  return (
    <div>
      {shown && (
        <div className="row baseline gap8">
          <AnimatedMoney cents={shown.balance} className="title-large" />
          <span className="body-small muted">{shown.title}</span>
        </div>
      )}
      <div
        ref={ref}
        className="chart-box touch-pan-y"
        style={{ height: H, marginTop: 8 }}
        onPointerDown={(e) => { drag.current = { moved: false }; setSel(idx(localX(e))); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => { if (drag.current) { drag.current.moved = true; setSel(idx(localX(e))) } }}
        onPointerUp={() => { if (drag.current?.moved) setSel(null); drag.current = null }}
        onPointerCancel={() => { drag.current = null; setSel(null) }}
      >
        {W > 0 && n > 0 && (
          <svg width={W} height={H} style={{ overflow: 'visible' }}>
            <defs>
              <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--primary)" stopOpacity={0.28} />
                <stop offset="1" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
              <clipPath id={`c${gid}`}><rect x={-4} y={-4} width={(W + 8) * progress} height={H + 8} /></clipPath>
            </defs>
            {minV < 0 && maxV > 0 && (
              <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--outline)" strokeDasharray="4 4" />
            )}
            <g clipPath={`url(#c${gid})`}>
              <path d={fill} fill={`url(#g${gid})`} />
              <path d={line} fill="none" stroke="var(--primary)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {sel != null && (
              <g>
                <line x1={x(sel)} x2={x(sel)} y1={0} y2={H} stroke="var(--outline)" />
                <circle cx={x(sel)} cy={y(values[sel])} r={6} fill="var(--primary)" />
                <circle cx={x(sel)} cy={y(values[sel])} r={3} fill="#fff" />
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  )
}

export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="row center gap6 label-medium">
      <span className="dot" style={{ background: color }} />
      {label}
    </span>
  )
}
