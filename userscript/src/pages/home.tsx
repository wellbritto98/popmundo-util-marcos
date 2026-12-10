import { ChevronRight, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { MODULES } from "@/popmundo/modules";
import { AppLink } from "@/router/app-link";

const cardClass = "flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent";

export function HomePage() {
  return (
    <div className="space-y-2">
      {MODULES.map((module) => (
        <AppLink key={module.id} to={module.path} className={cardClass}>
          <module.icon className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{module.group}</span>
              <span className="truncate text-sm font-medium">{module.title}</span>
              {!module.ready && (
                <Badge variant="outline" className="ml-auto shrink-0">
                  Em conversão
                </Badge>
              )}
            </span>
            <span className="block text-xs text-muted-foreground">{module.description}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </AppLink>
      ))}
      <AppLink to="/sobre" className={cardClass}>
        <Info className="size-5 shrink-0 text-muted-foreground" />
        <span className="flex-1 text-sm font-medium">Sobre</span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </AppLink>
    </div>
  );
}
