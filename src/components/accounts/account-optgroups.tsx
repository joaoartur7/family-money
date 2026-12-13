import type { AccountType } from "@/generated/prisma/enums";
import { isCashAccount } from "@/lib/defaults";

/** Opções de conta num <select> "Pago com"/"Recebido em": contas e dinheiro em espécie separados. */
export function AccountOptgroups({ accounts }: { accounts: { id: string; name: string; type: AccountType }[] }) {
  const groups = [
    { label: "Contas", items: accounts.filter((a) => !isCashAccount(a.type)) },
    { label: "Dinheiro", items: accounts.filter((a) => isCashAccount(a.type)) },
  ];
  return groups.map((g) =>
    g.items.length ? (
      <optgroup key={g.label} label={g.label}>
        {g.items.map((a) => (
          <option key={a.id} value={`acc:${a.id}`}>
            {a.name}
          </option>
        ))}
      </optgroup>
    ) : null,
  );
}
