import {
  Award,
  Briefcase,
  Bus,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  Smartphone,
  ShoppingBag,
  TrendingUp,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { TxType } from './types'

export interface CategoryDef {
  name: string
  icon: LucideIcon
  color: string
}

export const EXPENSE_CATEGORIES: CategoryDef[] = [
  { name: '餐饮', icon: Utensils, color: '#df5a3f' },
  { name: '交通', icon: Bus, color: '#4e8dd8' },
  { name: '购物', icon: ShoppingBag, color: '#c77dbb' },
  { name: '居住', icon: Home, color: '#8a9a72' },
  { name: '娱乐', icon: Gamepad2, color: '#e0a94e' },
  { name: '医疗', icon: HeartPulse, color: '#6fa8a1' },
  { name: '教育', icon: GraduationCap, color: '#8b7bd8' },
  { name: '人情', icon: Gift, color: '#d98c6b' },
  { name: '通讯', icon: Smartphone, color: '#6e9bb8' },
  { name: '其他', icon: MoreHorizontal, color: '#9aa1a0' },
]

export const INCOME_CATEGORIES: CategoryDef[] = [
  { name: '工资', icon: Wallet, color: '#2f9468' },
  { name: '奖金', icon: Award, color: '#4fa97c' },
  { name: '理财', icon: TrendingUp, color: '#3d8f6a' },
  { name: '兼职', icon: Briefcase, color: '#6bb08d' },
  { name: '红包', icon: Gift, color: '#c9a227' },
  { name: '其他', icon: MoreHorizontal, color: '#9aa1a0' },
]

export function categoriesOf(type: TxType) {
  return type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
}

export function categoryOf(type: TxType, name: string): CategoryDef {
  const list = categoriesOf(type)
  return list.find((c) => c.name === name) ?? list[list.length - 1]
}

export const CATEGORY_NAMES = {
  expense: EXPENSE_CATEGORIES.map((c) => c.name),
  income: INCOME_CATEGORIES.map((c) => c.name),
}
