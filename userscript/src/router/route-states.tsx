import { LoaderCircle } from "lucide-react";
import { isRouteErrorResponse, useLocation, useRouteError } from "react-router";
import { Button } from "@/components/ui/button";
import { AppLink } from "./app-link";

/** Mostrado enquanto o loader da rota inicial roda (veja `HydrateFallback` em `routes.tsx`). */
export function PageLoading() {
  return (
    <div className="flex items-center gap-2 p-2 text-sm text-muted-foreground">
      <LoaderCircle className="size-4 animate-spin" /> Carregando…
    </div>
  );
}

/** Erro de uma página (exceção ou loader que falhou). Fica dentro do layout, com o cabeçalho. */
export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error);

  return (
    <div className="space-y-3">
      <p className="text-sm text-destructive">Erro ao carregar a página: {message}</p>
      <AppLink to="/" asChild>
        <Button size="sm" variant="outline">
          Voltar ao início
        </Button>
      </AppLink>
    </div>
  );
}

/** Rota que não existe. */
export function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Nenhuma página em <code>{pathname}</code>.
      </p>
      <AppLink to="/" asChild>
        <Button size="sm" variant="outline">
          Voltar ao início
        </Button>
      </AppLink>
    </div>
  );
}
