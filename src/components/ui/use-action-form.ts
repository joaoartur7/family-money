"use client";

import { startTransition, useActionState, useCallback, useEffect, useRef, type FormEvent } from "react";
import type { ActionResult } from "@/lib/action";
import { toast } from "@/components/ui/toast";

/**
 * `useActionState` + callback de sucesso. Retorna [state, onSubmit, pending].
 * Quando a ação dá certo e devolve uma mensagem ("Despesa criada."), ela
 * aparece num aviso rápido (toast).
 *
 * O envio é feito por `onSubmit` (e não por `<form action>`) para que o React
 * não limpe os campos automaticamente: em caso de erro de validação o usuário
 * mantém o que digitou.
 */
export function useActionForm(
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>,
  onSuccess?: (state: NonNullable<ActionResult>) => void,
) {
  const [state, dispatch, pending] = useActionState(action, null);
  const callback = useRef(onSuccess);

  useEffect(() => {
    callback.current = onSuccess;
  });

  useEffect(() => {
    if (!state?.ok) return;
    if (state.message) toast(state.message);
    callback.current?.(state);
  }, [state]);

  const onSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (pending) return;
      const submitter = (event.nativeEvent as SubmitEvent).submitter;
      const formData = new FormData(event.currentTarget, submitter);
      startTransition(() => dispatch(formData));
    },
    [dispatch, pending],
  );

  return [state, onSubmit, pending] as const;
}
