"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { removeAssetAction, saveAssetAction } from "@/actions/assets";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Input, Label } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RowMenu } from "@/components/ui/row-menu";
import { toast } from "@/components/ui/toast";
import { iconFor } from "@/components/category-icon";
import { VALUABLE_KIND_ICON, VALUABLE_KIND_LABEL } from "@/lib/defaults";
import { OwnerField, type OwnerOptions } from "@/components/family/owner-field";
import { cn } from "@/lib/utils";

type Kind = keyof typeof VALUABLE_KIND_LABEL;

export type AssetInitial = {
  id: string;
  name: string;
  kind: Kind;
  valueCents: number;
  acquiredAt: string | null;
  notes: string | null;
  ownerId: string | null;
  fromFinancing: boolean;
};

const PLACEHOLDER: Record<Kind, string> = {
  PROPERTY: "Ex.: Apartamento da praia",
  VEHICLE: "Ex.: Moto Honda CG",
  JEWELRY: "Ex.: Relógio de ouro",
  ELECTRONICS: "Ex.: Notebook",
  ART: "Ex.: Coleção de selos",
  INVESTMENT: "Ex.: Ações fora do app",
  OTHER: "Ex.: Bicicleta",
};

export function AssetForm({ initial, onDone, owners }: { initial?: AssetInitial; onDone?: () => void; owners?: OwnerOptions }) {
  const [state, action, pending] = useActionForm(saveAssetAction, () => onDone?.());
  const [kind, setKind] = useState<Kind>(initial?.kind ?? "PROPERTY");
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="kind" value={kind} />
      <div>
        <Label>Tipo</Label>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Tipo do item">
          {(Object.keys(VALUABLE_KIND_LABEL) as Kind[]).map((k) => {
            const Icon = iconFor(VALUABLE_KIND_ICON[k]);
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-1.5 py-3 text-center text-[12px] leading-tight font-medium transition-colors",
                  kind === k ? "border-primary bg-primary-soft text-primary" : "border-border text-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                <Icon className="size-[18px]" />
                {VALUABLE_KIND_LABEL[k]}
              </button>
            );
          })}
        </div>
      </div>
      <Field label="Nome" htmlFor="asset-name" error={fe.name}>
        <Input id="asset-name" name="name" defaultValue={initial?.name} placeholder={PLACEHOLDER[kind]} maxLength={60} aria-invalid={!!fe.name} autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Quanto vale hoje" htmlFor="asset-value" error={fe.value}>
          <MoneyInput id="asset-value" name="value" defaultCents={initial?.valueCents} aria-invalid={!!fe.value} />
        </Field>
        <Field label="Desde quando é seu" htmlFor="asset-date" error={fe.acquiredAt} hint="Opcional">
          <Input id="asset-date" name="acquiredAt" type="date" defaultValue={initial?.acquiredAt ?? ""} />
        </Field>
      </div>
      <Field label="Observação" htmlFor="asset-notes" hint="Opcional">
        <Input id="asset-notes" name="notes" defaultValue={initial?.notes ?? ""} maxLength={200} placeholder="Ex.: Escritura no cartório central" />
      </Field>
      {owners ? <OwnerField id="asset-owner" label="Dono" owners={owners} value={initial ? initial.ownerId : undefined} /> : null}
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Salvando...">
          {initial ? "Salvar alterações" : "Adicionar ao patrimônio"}
        </SubmitButton>
      </div>
    </form>
  );
}

export function AssetDialog({ trigger, owners }: { trigger: ReactNode; owners?: OwnerOptions }) {
  return (
    <DialogTrigger trigger={trigger} title="Novo item de valor" description="Imóveis, veículos, joias e outros bens que fazem parte do seu patrimônio.">
      {(close) => <AssetForm onDone={close} owners={owners} />}
    </DialogTrigger>
  );
}

export function AssetActions({ asset, owners }: { asset: AssetInitial; owners?: OwnerOptions }) {
  const [mode, setMode] = useState<"edit" | "remove" | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <RowMenu
        label={`Ações de ${asset.name}`}
        items={[
          { label: "Editar", icon: <Pencil />, onSelect: () => setMode("edit") },
          { label: "Remover do patrimônio", icon: <Trash2 />, danger: true, onSelect: () => setMode("remove") },
        ]}
      />
      <Modal open={mode === "edit"} onClose={() => setMode(null)} title="Editar item">
        <AssetForm initial={asset} owners={owners} onDone={() => setMode(null)} />
      </Modal>
      <Modal open={mode === "remove"} onClose={() => setMode(null)} title="Remover do patrimônio" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            <strong className="text-fg">{asset.name}</strong> sai do patrimônio. Use quando o bem for vendido, doado ou perdido.
            {asset.fromFinancing ? " O financiamento quitado continua nas despesas e o bem não volta sozinho." : ""}
          </p>
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode(null)} disabled={pending}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await removeAssetAction(asset.id);
                  if (res && !res.ok) return setError(res.error ?? "Erro ao remover.");
                  if (res?.message) toast(res.message);
                  setMode(null);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Remover
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
