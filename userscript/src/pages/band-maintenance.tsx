import { Check } from "lucide-react";
import { RunLog } from "@/components/run-log";
import { StartRunButton } from "@/components/start-run-button";
import {
  BAND_ACTION_LABELS,
  BAND_MAINTENANCE_ID,
  BAND_MAINTENANCE_INITIAL,
  bandMaintenanceTask,
} from "@/popmundo/band/maintenance-task";

export function BandMaintenancePage() {
  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Faz em segundo plano, na banda do personagem atual, o que estiver pendente. O que já está em ordem é pulado.
      </p>
      <ul className="space-y-1">
        {BAND_ACTION_LABELS.map((label) => (
          <li key={label} className="flex items-center gap-2">
            <Check className="size-4 text-muted-foreground" /> {label}
            {label === "Pagar a equipe" && <span className="text-xs text-muted-foreground">(7 dias)</span>}
          </li>
        ))}
      </ul>
      <StartRunButton definition={bandMaintenanceTask} initialState={BAND_MAINTENANCE_INITIAL}>
        Executar manutenção
      </StartRunButton>
      <RunLog moduleId={BAND_MAINTENANCE_ID} />
    </div>
  );
}
