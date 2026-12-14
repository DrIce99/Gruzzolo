export const PALETTE: string[] = [
  '#E5484D', '#F76B15', '#FFB224', '#46A758', '#12A594',
  '#0090FF', '#3E63DD', '#8E4EC6', '#D6409F', '#978365',
  '#6E56CF', '#00A2C7', '#8DB600', '#AD7F58', '#687076',
]

export const ICON_KEYS = [
  'cart', 'restaurant', 'car', 'moto', 'bus', 'home', 'bolt', 'health', 'spa', 'sport',
  'game', 'gift', 'shirt', 'pets', 'school', 'flight', 'phone', 'music', 'work', 'savings',
  'wallet', 'bank', 'card', 'star',
] as const

/** Indovina un'icona dal nome della categoria. */
export function iconFor(name: string): string {
  const n = name.toLowerCase()
  const has = (...k: string[]) => k.some((x) => n.includes(x))
  if (has('aliment', 'spesa', 'supermerc')) return 'cart'
  if (has('ristor', 'cibo', 'pranzo', 'cena')) return 'restaurant'
  if (has('moto')) return 'moto'
  if (has('auto', 'benzin', 'carbur')) return 'car'
  if (has('traspor', 'treno', 'metro', 'bus')) return 'bus'
  if (has('casa', 'affitto')) return 'home'
  if (has('bollet', 'utenz', 'abbonam')) return 'bolt'
  if (has('salute', 'medic', 'farmac')) return 'health'
  if (has('igiene', 'bellez')) return 'spa'
  if (has('sport', 'palestra')) return 'sport'
  if (has('intratten', 'giochi', 'svago')) return 'game'
  if (has('regal')) return 'gift'
  if (has('abbigl', 'vestit')) return 'shirt'
  if (has('animal')) return 'pets'
  if (has('istruz', 'scuola', 'univ')) return 'school'
  if (has('viagg', 'vacanz')) return 'flight'
  if (has('telefon', 'internet')) return 'phone'
  if (has('stipend', 'lavoro', 'salario')) return 'work'
  if (has('rispar')) return 'savings'
  if (has('deposit', 'banca', 'interess')) return 'bank'
  return 'star'
}
