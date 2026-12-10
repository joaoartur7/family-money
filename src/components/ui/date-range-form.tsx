import Form from "next/form";
import { buttonClass } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

/**
 * Formulário "De / Até" (GET na própria página). No celular, as duas datas
 * ficam lado a lado e o botão embaixo. `hidden`: parâmetros da URL a manter.
 */
export function DateRangeForm({
  action,
  from,
  to,
  hidden,
  submitLabel,
  label,
}: {
  action: string;
  from: string;
  to: string;
  hidden: Record<string, string | undefined>;
  submitLabel: string;
  label: string;
}) {
  return (
    <Form
      key={`${from}_${to}`}
      action={action}
      scroll={false}
      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
      aria-label={label}
    >
      {Object.entries(hidden).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
      <label className="flex min-w-0 flex-col gap-1 text-[12px] text-muted sm:flex-row sm:items-center sm:gap-2 sm:text-[13px]">
        De
        <span className="block sm:w-[9.75rem]">
          <Input type="date" name="de" defaultValue={from} min="1970-01-01" max="2100-12-31" required className="h-9" />
        </span>
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-[12px] text-muted sm:flex-row sm:items-center sm:gap-2 sm:text-[13px]">
        Até
        <span className="block sm:w-[9.75rem]">
          <Input type="date" name="ate" defaultValue={to} min="1970-01-01" max="2100-12-31" required className="h-9" />
        </span>
      </label>
      <button type="submit" className={buttonClass("primary", "sm", "col-span-2 h-9")}>
        {submitLabel}
      </button>
    </Form>
  );
}
