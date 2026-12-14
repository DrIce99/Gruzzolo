import { useEffect, useRef } from 'react'

/**
 * Pila dei pannelli aperti (fogli, dialoghi): il tasto Indietro di Android chiude l'ultimo.
 * App.tsx consuma la pila nel listener "backButton".
 */
const stack: { current: () => void }[] = []

export function useBackHandler(active: boolean, onBack: () => void) {
  const ref = useRef(onBack)
  ref.current = onBack
  useEffect(() => {
    if (!active) return
    stack.push(ref)
    return () => {
      const i = stack.lastIndexOf(ref)
      if (i >= 0) stack.splice(i, 1)
    }
  }, [active])
}

/** Ritorna true se ha chiuso qualcosa. */
export function popBack(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.current()
  return true
}
