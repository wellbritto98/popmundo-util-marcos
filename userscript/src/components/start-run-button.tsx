import { Play } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { type RunDefinition, startRun, useRun } from "@/lib/run";

/**
 * Botão que inicia uma tarefa. Fica desabilitado enquanto qualquer execução roda (uma por vez
 * em todo o script) e avisa qual está rodando.
 */
export function StartRunButton<S>({
  definition,
  initialState,
  children,
}: {
  definition: RunDefinition<S>;
  initialState: S;
  children: ReactNode;
}) {
  const run = useRun();
  const busy = run?.status === "running";

  return (
    <div className="space-y-1">
      <Button disabled={busy} onClick={() => startRun(definition, initialState)}>
        <Play /> {children}
      </Button>
      {busy && run.module !== definition.id && (
        <p className="text-xs text-muted-foreground">Aguarde: "{run.title}" está rodando.</p>
      )}
    </div>
  );
}
