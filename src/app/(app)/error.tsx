"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <TriangleAlert className="size-5" />
      </span>
      <h1 className="mt-4 text-lg font-semibold">Algo deu errado</h1>
      <p className="mt-1 text-sm text-muted">Não foi possível carregar esta página. Tente novamente.</p>
      {error.digest ? <p className="mt-2 font-mono text-[11px] text-subtle">{error.digest}</p> : null}
      <Button className="mt-6" onClick={reset}>
        <RotateCcw />
        Tentar de novo
      </Button>
    </Card>
  );
}
