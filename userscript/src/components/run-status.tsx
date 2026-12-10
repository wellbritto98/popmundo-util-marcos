import { CircleCheck, CircleX, LoaderCircle, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearRun, type RunRecord, stopRun, useRun } from "@/lib/run";
import { cn } from "@/lib/utils";

/** Fração concluída (0 a 1), ou `null` se a execução não informou progresso. */
export function runFraction(run: RunRecord): number | null {
  if (!run.progress || run.progress.total <= 0) return null;
  return Math.min(1, run.progress.done / run.progress.total);
}

export function RunStatusIcon({ run, className }: { run: RunRecord; className?: string }) {
  if (run.status === "running") return <LoaderCircle className={cn("animate-spin", className)} />;
  if (run.status === "done") return <CircleCheck className={cn("text-emerald-600", className)} />;
  if (run.status === "error") return <CircleX className={cn("text-destructive", className)} />;
  return <Square className={cn("text-muted-foreground", className)} />;
}

/**
 * Barra fina, abaixo do cabeçalho do painel, com a execução atual: título, status, progresso
 * e Parar (ou Fechar, quando já terminou). Aparece em todas as páginas do painel.
 */
export function RunStatusBar() {
  const run = useRun();
  if (!run) return null;
  const fraction = runFraction(run);

  return (
    <div className="shrink-0 space-y-2 border-b bg-muted/50 px-4 py-2 text-sm">
      <div className="flex items-center gap-2">
        <RunStatusIcon run={run} className="size-4 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{run.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{run.message}</span>
        </span>
        {run.progress && (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {run.progress.done}/{run.progress.total}
          </span>
        )}
        {run.status === "running" ? (
          <Button size="sm" variant="destructive" onClick={() => stopRun()}>
            <Square /> Parar
          </Button>
        ) : (
          <Button size="icon" variant="ghost" className="size-7" onClick={clearRun} aria-label="Dispensar">
            <X />
          </Button>
        )}
      </div>
      {fraction !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-[width]" style={{ width: `${fraction * 100}%` }} />
        </div>
      )}
    </div>
  );
}
