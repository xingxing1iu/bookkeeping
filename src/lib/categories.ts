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
  Tag,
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

/** 用户自定义分类（由 CategoryProvider 写入，切换账本时替换） */
interface RuntimeCategory extends CategoryDef {
  type: TxType
}

let runtimeCategories: RuntimeCategory[] = []

export function setRuntimeCategories(items: { type: TxType; name: string; color: string }[]) {
  runtimeCategories = items.map((item) => ({ ...item, icon: Tag }))
}

export function customCategoriesOf(type: TxType): CategoryDef[] {
  return runtimeCategories
    .filter((item) => item.type === type)
    .map((item) => ({ name: item.name, color: item.color, icon: item.icon }))
}

export function categoriesOf(type: TxType): CategoryDef[] {
  // 账本初始化过分类后，以数据库里的分类为准（内置分类也可删除）
  const runtime = customCategoriesOf(type)
  if (runtime.length > 0) return runtime
  return type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
}

export function categoryOf(type: TxType, name: string): CategoryDef {
  const builtin = (type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).find(
    (item) => item.name === name,
  )
  const runtime = runtimeCategories.find((item) => item.type === type && item.name === name)

  if (runtime) {
    // 内置分类保留下原来的图标，颜色以数据库为准
    return { name: runtime.name, color: runtime.color, icon: builtin?.icon ?? Tag }
  }
  if (builtin) return builtin

  const fallback = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
  return fallback[fallback.length - 1]
}

export const CATEGORY_NAMES = {
  expense: EXPENSE_CATEGORIES.map((c) => c.name),
  income: INCOME_CATEGORIES.map((c) => c.name),
}
