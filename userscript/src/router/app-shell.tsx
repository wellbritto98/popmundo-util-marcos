import { ArrowLeft, House, LoaderCircle, X } from "lucide-react";
import { Outlet, useLocation, useMatches, useNavigate, useNavigation } from "react-router";
import { RunStatusBar } from "@/components/run-status";
import { Button } from "@/components/ui/button";
import { usePanel } from "@/components/floating-panel";
import { AppLink } from "./app-link";

/** Dados extras de uma rota, em `handle` (veja `routes.tsx`). */
export interface RouteHandle {
  /** Título mostrado no cabeçalho do painel. */
  title?: string;
}

/**
 * Layout de todas as páginas: cabeçalho com Voltar, título da rota, Início e Fechar; a barra
 * da execução em andamento (se houver); e a página atual embaixo.
 */
export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigation = useNavigation();
  const matches = useMatches();
  const panel = usePanel();

  const title =
    [...matches].reverse().map((match) => (match.handle as RouteHandle | undefined)?.title).find(Boolean) ?? "";
  // A primeira entrada do histórico em memória tem a chave "default": dali não há para onde voltar.
  const canGoBack = location.key !== "default";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-1 border-b px-2 py-2">
        <Button variant="ghost" size="icon" disabled={!canGoBack} onClick={() => void navigate(-1)} aria-label="Voltar">
          <ArrowLeft />
        </Button>
        <h2 className="flex-1 truncate text-base font-semibold">{title}</h2>
        {navigation.state === "loading" && <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
        {location.pathname !== "/" && (
          <AppLink to="/" asChild>
            <Button variant="ghost" size="icon" aria-label="Início">
              <House />
            </Button>
          </AppLink>
        )}
        <Button variant="ghost" size="icon" onClick={panel.close} aria-label="Fechar painel">
          <X />
        </Button>
      </header>
      <RunStatusBar />
      <main className="min-h-0 flex-1 overflow-y-auto p-4">
        <Outlet />
      </main>
    </div>
  );
}
