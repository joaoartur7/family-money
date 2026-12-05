import { CalendarClock, CheckCircle2, Clock, Lock, Minus, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { INVOICE_STATUS_LABEL, type InvoiceStatus } from "@/lib/dates";

const TONE = {
  open: "primary",
  closed: "warning",
  overdue: "danger",
  paid: "success",
  future: "neutral",
  empty: "neutral",
} as const;

const ICON = {
  open: Clock,
  closed: Lock,
  overdue: TriangleAlert,
  paid: CheckCircle2,
  future: CalendarClock,
  empty: Minus,
} as const;

/** Status da fatura sempre com ícone + rótulo (nunca só cor). */
export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const Icon = ICON[status];
  return (
    <Badge tone={TONE[status]}>
      <Icon />
      {INVOICE_STATUS_LABEL[status]}
    </Badge>
  );
}
