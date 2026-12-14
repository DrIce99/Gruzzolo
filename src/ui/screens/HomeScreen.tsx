import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, Download, EllipsisVertical, Minus, Plus, Upload } from 'lucide-react'
import { useStore } from '../store'
import { Fmt } from '../fmt'
import { CategoryIcon } from '../icons'
import { AnimatedMoney, EmptyHint, PeriodBar, ScreenScaffold, Segmented, SliceRow } from '../components/common'
import { DonutChart, EXPENSE, INCOME } from '../components/charts'
import { WalletStrip } from './Accounts'
import type { EditorMode } from './Editors'

export function HomeScreen({ onOpenFilters, onAdd, onImport }: {
  onOpenFilters: () => void; onAdd: (t: EditorMode) => void; onImport: () => void
}) {
  const s = useStore()
  const [showIncome, setShowIncome] = useState(() => sessionStorage.getItem('home.income') === '1')
  const [selected, setSelected] = useState<number | null>(null)
  const [menu, setMenu] = useState(false)
  useEffect(() => sessionStorage.setItem('home.income', showIncome ? '1' : '0'), [showIncome])

  const slices = showIncome ? s.incomeSlices : s.expenseSlices
  const total = showIncome ? s.income : s.expense
  const accent = showIncome ? INCOME : EXPENSE
  const sel = slices.find((x) => x.categoryId === selected)

  return (
    <ScreenScaffold
      title="Gruzzolo"
      actions={
        <div className="menu-host">
          <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Menu"><EllipsisVertical /></button>
          {menu && <Menu onClose={() => setMenu(false)} items={[
            { icon: <Upload size={20} />, label: 'Importa CSV (Monefy)', onClick: onImport },
            { icon: <Download size={20} />, label: 'Esporta CSV', onClick: s.exportCsv },
          ]} />}
        </div>
      }
    >
      <PeriodBar filters={s.filters} onShift={s.shift} onOpenFilters={onOpenFilters} />
      <BalanceCard />
      <WalletStrip />
      <Segmented className="mx16 my8" options={['Uscite', 'Entrate']} selected={showIncome ? 1 : 0}
        onSelect={(i) => { setShowIncome(i === 1); setSelected(null) }} />

      <div className="donut-wrap">
        <DonutChart slices={slices} selectedId={selected} onSelect={setSelected}>
          <div key={sel?.categoryId ?? 'tot'} className="donut-center-content pop-in">
            {sel ? (
              <>
                <CategoryIcon icon={sel.icon} color={sel.color} size={36} />
                <div className="label-large">{sel.name}</div>
                <div className="headline-small">{Fmt.money(sel.total)}</div>
              </>
            ) : (
              <>
                <div className="label-large muted">{showIncome ? 'Entrate' : 'Uscite'}</div>
                <AnimatedMoney cents={total} className="headline-medium" color={accent} />
              </>
            )}
          </div>
        </DonutChart>
      </div>

      <div className="row gap12 p16">
        <button className="quick-add" style={{ color: INCOME }} onClick={() => onAdd('INCOME')}><Plus /> Entrata</button>
        <button className="quick-add" style={{ color: EXPENSE }} onClick={() => onAdd('EXPENSE')}><Minus /> Uscita</button>
        {s.accounts.length > 1 && (
          <button className="quick-add" style={{ color: 'var(--primary)' }} onClick={() => onAdd('TRANSFER')} aria-label="Trasferimento">
            <ArrowLeftRight /> Sposta
          </button>
        )}
      </div>

      {slices.length === 0 && !s.loading && (
        <EmptyHint title="Nessun movimento in questo periodo" body="Aggiungine uno, oppure importa il CSV di Monefy dal menu ⋮" />
      )}
      <div className="mx12 pb32">
        {slices.map((x) => (
          <SliceRow key={x.categoryId} s={x} total={total} selected={x.categoryId === selected}
            onClick={() => setSelected(selected === x.categoryId ? null : x.categoryId)} />
        ))}
      </div>
    </ScreenScaffold>
  )
}

function BalanceCard() {
  const s = useStore()
  return (
    <div className="card elevated mx16 my8 p20 r24">
      <div className="label-large muted">Saldo complessivo</div>
      <AnimatedMoney cents={s.totalBalance} className="display-small" />
      <div className="row mt12">
        <div className="grow"><div className="label-medium">Entrate</div><AnimatedMoney cents={s.income} className="title-medium" color={INCOME} /></div>
        <div className="grow"><div className="label-medium">Uscite</div><AnimatedMoney cents={s.expense} className="title-medium" color={EXPENSE} /></div>
        <div className="grow"><div className="label-medium">Netto</div><AnimatedMoney cents={s.income - s.expense} className="title-medium" signed /></div>
      </div>
    </div>
  )
}

function Menu({ items, onClose }: { items: { icon: React.ReactNode; label: string; onClick: () => void }[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose() }
    document.addEventListener('pointerdown', h)
    return () => document.removeEventListener('pointerdown', h)
  }, [onClose])
  return (
    <div ref={ref} className="menu">
      {items.map((it) => (
        <button key={it.label} onClick={() => { onClose(); it.onClick() }}>{it.icon}<span>{it.label}</span></button>
      ))}
    </div>
  )
}
