import { useRun } from "@/lib/run";
import { cn } from "@/lib/utils";

const KIND_CLASS = {
  info: "text-muted-foreground",
  success: "text-emerald-600 dark:text-emerald-400",
  error: "text-destructive",
} as const;

/** Registro da execução atual, se ela for do módulo `moduleId`. Mais recente embaixo. */
export function RunLog({ moduleId, className }: { moduleId: string; className?: string }) {
  const run = useRun();
  if (!run || run.module !== moduleId || run.log.length === 0) return null;

  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs font-medium text-muted-foreground">Registro</p>
      <ol className="max-h-64 space-y-1 overflow-y-auto rounded-md border p-2 text-xs">
        {run.log.map((entry, index) => (
          <li key={index} className={KIND_CLASS[entry.kind]}>
            <span className="tabular-nums text-muted-foreground">{new Date(entry.at).toLocaleTimeString()} </span>
            {entry.text}
          </li>
        ))}
      </ol>
    </div>
  );
}
