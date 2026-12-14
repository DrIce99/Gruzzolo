import { useEffect, useRef, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { ChartLine, ChartPie, ReceiptText, Shapes, X } from 'lucide-react'
import { StoreProvider, useStore } from './ui/store'
import { popBack } from './ui/back'
import { isNative, listenOpenedFiles } from './native/platform'
import { FilterSheet } from './ui/components/FilterSheet'
import { HomeScreen } from './ui/screens/HomeScreen'
import { TransactionsScreen } from './ui/screens/TransactionsScreen'
import { StatsScreen } from './ui/screens/StatsScreen'
import { CategoriesScreen } from './ui/screens/CategoriesScreen'
import { type EditorRequest, ImportDialog, TransactionEditorSheet } from './ui/screens/Editors'

const DESTS = [
  { id: 'home', label: 'Panoramica', icon: ChartPie },
  { id: 'list', label: 'Movimenti', icon: ReceiptText },
  { id: 'stats', label: 'Statistiche', icon: ChartLine },
  { id: 'cats', label: 'Categorie', icon: Shapes },
] as const
type Dest = (typeof DESTS)[number]['id']

export default function App() {
  return <StoreProvider><Root /></StoreProvider>
}

function Root() {
  const s = useStore()
  const [dest, setDest] = useState<Dest>('home')
  const [editor, setEditor] = useState<EditorRequest | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const destRef = useRef(dest)
  destRef.current = dest
  const prepareImport = useRef(s.prepareImport)
  prepareImport.current = s.prepareImport

  // "Apri con Gruzzolo" da file manager (solo Android)
  useEffect(() => listenOpenedFiles((text) => prepareImport.current(text)), [])

  // Tasto Indietro: chiude il pannello aperto, poi torna alla Panoramica, poi esce
  useEffect(() => {
    if (!isNative) return
    const h = CapApp.addListener('backButton', () => {
      if (popBack()) return
      if (destRef.current !== 'home') setDest('home')
      else CapApp.exitApp()
    })
    return () => { h.then((x) => x.remove()) }
  }, [])

  const openFilters = () => setShowFilters(true)

  return (
    <div className="app">
      <main className="content">
        {DESTS.map((d) => (
          <div key={d.id} className={`page ${dest === d.id ? 'active' : ''}`} aria-hidden={dest !== d.id}>
            {d.id === 'home' && (
              <HomeScreen onOpenFilters={openFilters} onAdd={(type) => setEditor({ type })} onImport={() => fileInput.current?.click()} />
            )}
            {d.id === 'list' && (
              <TransactionsScreen onOpenFilters={openFilters} onEdit={(r) => setEditor({ type: 'EXPENSE', existing: r })}
                onEditTransfer={(t) => setEditor({ type: 'TRANSFER', transfer: t })}
                onAdd={() => setEditor({ type: 'EXPENSE' })} />
            )}
            {d.id === 'stats' && <StatsScreen onOpenFilters={openFilters} />}
            {d.id === 'cats' && <CategoriesScreen />}
          </div>
        ))}
      </main>

      <nav className="nav-bar">
        {DESTS.map((d) => {
          const I = d.icon
          return (
            <button key={d.id} className={`nav-item ${dest === d.id ? 'on' : ''}`} onClick={() => setDest(d.id)}>
              <span className="nav-pill"><I size={22} /></span>
              <span className="nav-label">{d.label}</span>
            </button>
          )
        })}
      </nav>

      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) s.prepareImport(await f.text())
        }}
      />

      <FilterSheet open={showFilters} onClose={() => setShowFilters(false)} />
      <TransactionEditorSheet
        req={editor}
        onClose={() => setEditor(null)}
        onSave={(d) => { s.saveMovement(d); setEditor(null) }}
        onDelete={(r) => { s.deleteMovement(r); setEditor(null) }}
        onSaveTransfer={(d) => { s.saveTransfer(d); setEditor(null) }}
        onDeleteTransfer={(t) => { s.deleteTransfer(t); setEditor(null) }}
      />
      {s.importPreview && <ImportDialog p={s.importPreview} onConfirm={s.confirmImport} onDismiss={s.cancelImport} />}
      <Snackbar />
    </div>
  )
}

function Snackbar() {
  const { message, dismissMessage } = useStore()
  useEffect(() => {
    if (!message) return
    const t = setTimeout(dismissMessage, message.action ? 5000 : 4000)
    return () => clearTimeout(t)
  }, [message, dismissMessage])
  if (!message) return null
  return (
    <div key={message.id} className="snackbar" role="status">
      <span className="grow">{message.text}</span>
      {message.action ? (
        <button className="snack-action" onClick={() => { message.onAction?.(); dismissMessage() }}>{message.action}</button>
      ) : (
        <button className="icon-btn small" onClick={dismissMessage} aria-label="Chiudi"><X size={18} /></button>
      )}
    </div>
  )
}
