import { findModule } from "@/popmundo/modules";

/** Página de um módulo que ainda não foi convertido da v1. */
export function ModulePendingPage({ moduleId }: { moduleId: string }) {
  const module = findModule(moduleId);
  if (!module) return null;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3">
        <module.icon className="size-6 text-muted-foreground" />
        <p className="font-medium">{module.description}</p>
      </div>
      <p className="text-muted-foreground">
        Este módulo ainda está sendo convertido da versão 1 (fase {module.phase} do plano de conversão). Até lá, use o
        Popmundo Utils antigo para ele.
      </p>
    </div>
  );
}
