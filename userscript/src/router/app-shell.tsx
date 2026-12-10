import { ArrowLeft, House, LoaderCircle } from "lucide-react";
import { Outlet, useLocation, useMatches, useNavigate, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";
import { AppLink } from "./app-link";

/** Dados extras de uma rota, em `handle` (veja `routes.tsx`). */
export interface RouteHandle {
  /** Título mostrado no cabeçalho do painel. */
  title?: string;
}

/**
 * Layout de todas as páginas: cabeçalho com Voltar, título da rota e Início, e a página
 * atual embaixo. Fica dentro do `DialogContent` do App (por isso usa `DialogTitle`).
 */
export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigation = useNavigation();
  const matches = useMatches();

  const title =
    [...matches].reverse().map((match) => (match.handle as RouteHandle | undefined)?.title).find(Boolean) ?? "";
  // A primeira entrada do histórico em memória tem a chave "default": dali não há para onde voltar.
  const canGoBack = location.key !== "default";

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <header className="flex shrink-0 items-center gap-1 pr-8">
        <Button variant="ghost" size="icon" disabled={!canGoBack} onClick={() => void navigate(-1)} aria-label="Voltar">
          <ArrowLeft />
        </Button>
        <DialogTitle className="flex-1 truncate">{title}</DialogTitle>
        {navigation.state === "loading" && <LoaderCircle className="size-4 animate-spin text-muted-foreground" />}
        {location.pathname !== "/" && (
          <AppLink to="/" asChild>
            <Button variant="ghost" size="icon" aria-label="Início">
              <House />
            </Button>
          </AppLink>
        )}
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
