import type { LucideIcon } from "lucide-react";
import { ChevronRight, CircleHelp, FlaskConical, User } from "lucide-react";
import { AppLink } from "@/router/app-link";

interface PageEntry {
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

const PAGES: PageEntry[] = [
  {
    to: "/personagem",
    title: "Meu personagem",
    description: "Exemplo de loader: busca a página do personagem pela fila do timedFetch.",
    icon: User,
  },
  {
    to: "/utils",
    title: "Teste das utils",
    description: "Um botão para cada função de @/popmundo/utils.",
    icon: FlaskConical,
  },
  {
    to: "/nao-existe",
    title: "Página inexistente",
    description: "Mostra a página de rota não encontrada.",
    icon: CircleHelp,
  },
];

export function HomePage() {
  return (
    <div className="space-y-2">
      {PAGES.map((page) => (
        <AppLink
          key={page.to}
          to={page.to}
          className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent"
        >
          <page.icon className="size-5 shrink-0 text-muted-foreground" />
          <span className="flex-1">
            <span className="block text-sm font-medium">{page.title}</span>
            <span className="block text-xs text-muted-foreground">{page.description}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </AppLink>
      ))}
    </div>
  );
}
