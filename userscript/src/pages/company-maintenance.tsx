import { RunLog } from "@/components/run-log";
import { StartRunButton } from "@/components/start-run-button";
import {
  COMPANY_MAINTENANCE_ID,
  COMPANY_MAINTENANCE_INITIAL,
  companyMaintenanceTask,
} from "@/popmundo/company/maintenance-task";

export function CompanyMaintenancePage() {
  return (
    <div className="space-y-4 text-sm">
      <p className="text-muted-foreground">
        Lista as companhias do personagem atual e repara os locais de cada uma, em segundo plano. Companhias sem
        conserto pendente são puladas.
      </p>
      <StartRunButton definition={companyMaintenanceTask} initialState={COMPANY_MAINTENANCE_INITIAL}>
        Reparar todos os locais
      </StartRunButton>
      <RunLog moduleId={COMPANY_MAINTENANCE_ID} />
    </div>
  );
}
