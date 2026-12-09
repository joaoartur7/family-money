import { Field, Select } from "@/components/ui/field";

/** Membros da família para escolher o dono (titular/responsável) de uma conta ou meta. */
export type OwnerOptions = { members: { id: string; name: string }[]; defaultId: string | null };

/**
 * Campo "Titular"/"Responsável" na família. Vazio = da família (de todos):
 * aparece só na visão "Família toda".
 */
export function OwnerField({ id, label, owners, value }: { id: string; label: string; owners: OwnerOptions; value?: string | null }) {
  return (
    <Field label={label} htmlFor={id} hint="Usado no filtro por membro.">
      <Select id={id} name="ownerId" defaultValue={value === undefined ? (owners.defaultId ?? "") : (value ?? "")}>
        <option value="">Família (de todos)</option>
        {owners.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}
