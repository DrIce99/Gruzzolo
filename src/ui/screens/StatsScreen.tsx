import { useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { activeCount } from '../../logic/filters'
import { AnimatedMoney, PeriodBar, ScreenScaffold, Segmented, SliceRow } from '../components/common'
import { BalanceLine, EXPENSE, INCOME, IncomeExpenseBars } from '../components/charts'

export function StatsScreen({ onOpenFilters }: { onOpenFilters: () => void }) {
  const s = useStore()
  const [incomeCats, setIncomeCats] = useState(false)
  const net = s.income - s.expense
  const rate = s.income > 0 ? (net * 100) / s.income : null
  const list = incomeCats ? s.incomeSlices : s.expenseSlices
  const tot = incomeCats ? s.income : s.expense

  return (
    <ScreenScaffold title="Statistiche">
      <PeriodBar filters={s.filters} onShift={s.shift} onOpenFilters={onOpenFilters} />
      <div className="px16 stack12 pb32">
        <div className="row gap12">
          <StatTile label="Entrate"><AnimatedMoney cents={s.income} className="title-large" color={INCOME} /></StatTile>
          <StatTile label="Uscite"><AnimatedMoney cents={s.expense} className="title-large" color={EXPENSE} /></StatTile>
        </div>
        <div className="row gap12">
          <StatTile label="Risparmio netto">
            <AnimatedMoney cents={net} className="title-large" color={net >= 0 ? INCOME : EXPENSE} signed />
          </StatTile>
          <StatTile label="Tasso di risparmio">
            <span className="title-large">{rate == null ? '—' : `${Math.round(rate)}%`}</span>
          </StatTile>
        </div>
        <StatTile label="Spesa media giornaliera">
          <AnimatedMoney cents={Math.trunc(s.expense / s.rangeDays)} className="title-large" />
        </StatTile>

        <ChartCard title="Entrate e uscite" subtitle={s.dailyBuckets ? 'Per giorno · tocca una barra' : 'Per mese · tocca una barra'}>
          <IncomeExpenseBars buckets={s.buckets} />
        </ChartCard>

        <ChartCard
          title="Andamento del saldo"
          subtitle={activeCount(s.filters) > 0
            ? 'Cumulativo dei movimenti filtrati · trascina per esplorare'
            : `Saldo a fine ${s.dailyBuckets ? 'giornata' : 'mese'} · trascina per esplorare`}
        >
          <BalanceLine buckets={s.buckets} />
        </ChartCard>

        <ChartCard title="Per categoria">
          <Segmented options={['Uscite', 'Entrate']} selected={incomeCats ? 1 : 0} onSelect={(i) => setIncomeCats(i === 1)} />
          <div key={String(incomeCats)} className="fade-in mt8">
            {list.length === 0 && <div className="muted">Nessun dato</div>}
            {list.map((x) => <SliceRow key={x.categoryId} s={x} total={tot} selected={false} />)}
          </div>
        </ChartCard>
      </div>
    </ScreenScaffold>
  )
}

function StatTile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="card elevated p16 grow basis0">
      <div className="label-medium muted">{label}</div>
      <div className="mt4">{children}</div>
    </div>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="card elevated p16">
      <div className="title-medium">{title}</div>
      {subtitle && <div className="body-small muted">{subtitle}</div>}
      <div className="mt12">{children}</div>
    </div>
  )
}
