import { createElement } from "react";
import {
  Baby,
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Coins,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gem,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Music,
  Package,
  Palette,
  PawPrint,
  PiggyBank,
  Pill,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Target,
  TrendingUp,
  Bus,
  Utensils,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  house: House,
  utensils: Utensils,
  "shopping-cart": ShoppingCart,
  car: Car,
  fuel: Fuel,
  bus: Bus,
  "heart-pulse": HeartPulse,
  pill: Pill,
  "graduation-cap": GraduationCap,
  book: BookOpen,
  gamepad: Gamepad2,
  film: Film,
  music: Music,
  "shopping-bag": ShoppingBag,
  shirt: Shirt,
  repeat: Repeat,
  zap: Zap,
  smartphone: Smartphone,
  wifi: Wifi,
  "paw-print": PawPrint,
  baby: Baby,
  dumbbell: Dumbbell,
  coffee: Coffee,
  plane: Plane,
  gift: Gift,
  wrench: Wrench,
  briefcase: Briefcase,
  "trending-up": TrendingUp,
  laptop: Laptop,
  coins: Coins,
  "piggy-bank": PiggyBank,
  landmark: Landmark,
  sparkles: Sparkles,
  gem: Gem,
  palette: Palette,
  package: Package,
  target: Target,
  tag: Tag,
};

export function iconFor(key: string | null | undefined): LucideIcon {
  return (key && CATEGORY_ICONS[key]) || Tag;
}

/** Ícone em um quadrado arredondado com fundo na cor (suave) da categoria. */
export function CategoryIcon({
  icon,
  color,
  size = "md",
  className,
}: {
  icon?: string | null;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const c = color ?? "#64748b";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl",
        size === "sm" && "size-7 rounded-lg [&_svg]:size-3.5",
        size === "md" && "size-9 [&_svg]:size-4",
        size === "lg" && "size-11 [&_svg]:size-5",
        className,
      )}
      style={{ background: `color-mix(in srgb, ${c} 14%, transparent)`, color: c }}
      aria-hidden
    >
      {createElement(iconFor(icon), { strokeWidth: 2 })}
    </span>
  );
}
