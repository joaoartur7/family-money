import { Building2, Coins, Landmark, LineChart, PiggyBank, Wallet, type LucideIcon } from "lucide-react";
import type { AccountType } from "@/generated/prisma/enums";

/** Ícone de cada tipo de conta. */
export const ACCOUNT_TYPE_ICON: Record<AccountType, LucideIcon> = {
  CHECKING: Landmark,
  SAVINGS: PiggyBank,
  INVESTMENT: LineChart,
  WALLET: Wallet,
  OTHER: Building2,
  PIGGY_BANK: Coins,
};
