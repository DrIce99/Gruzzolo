import {
  Bike, Briefcase, CreditCard, Bus, Car, Gamepad2, Gift, GraduationCap, Hospital, House, Landmark, type LucideIcon, Music,
  PawPrint, PiggyBank, Plane, Shirt, ShoppingCart, Smartphone, Sparkles, Star, Tag, Utensils, Volleyball, Wallet, Zap,
} from 'lucide-react'
import { ICON_KEYS } from '../data/categoryStyle'

export const CATEGORY_ICONS: Record<(typeof ICON_KEYS)[number], LucideIcon> = {
  cart: ShoppingCart, restaurant: Utensils, car: Car, moto: Bike, bus: Bus, home: House, bolt: Zap,
  health: Hospital, spa: Sparkles, sport: Volleyball, game: Gamepad2, gift: Gift, shirt: Shirt, pets: PawPrint,
  school: GraduationCap, flight: Plane, phone: Smartphone, music: Music, work: Briefcase, savings: PiggyBank,
  wallet: Wallet, bank: Landmark, card: CreditCard, star: Star,
}

export const iconOf = (key: string): LucideIcon => (CATEGORY_ICONS as Record<string, LucideIcon>)[key] ?? Tag

export function CategoryIcon({ icon, color, size = 40 }: { icon: string; color: string; size?: number }) {
  const I = iconOf(icon)
  return (
    <span className="cat-icon" style={{ width: size, height: size, background: color }}>
      <I size={Math.round(size * 0.52)} color="#fff" strokeWidth={2.2} />
    </span>
  )
}
