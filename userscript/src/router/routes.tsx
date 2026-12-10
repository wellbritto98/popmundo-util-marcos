import type { RouteObject } from "react-router";
import { AboutPage } from "@/pages/about";
import { HomePage } from "@/pages/home";
import { ModulePendingPage } from "@/pages/module-pending";
import { MODULES } from "@/popmundo/modules";
import { AppShell, type RouteHandle } from "./app-shell";
import { NotFoundPage, RouteError } from "./route-states";

/**
 * Páginas do painel. Cada módulo de `src/popmundo/modules.ts` tem uma rota; enquanto não é
 * convertido, mostra `ModulePendingPage`. Ao converter um módulo, troque o `element` da rota
 * dele pela página do módulo.
 *
 * Nenhuma página faz requisição ao abrir: só depois de um clique (veja CLAUDE.md).
 */
const moduleRoutes: RouteObject[] = MODULES.map((module) => ({
  path: module.path.slice(1),
  element: <ModulePendingPage moduleId={module.id} />,
  handle: { title: module.title } satisfies RouteHandle,
}));

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: AppShell,
    children: [
      {
        // Rota sem caminho só para o ErrorBoundary: o erro aparece dentro do layout.
        ErrorBoundary: RouteError,
        children: [
          { index: true, Component: HomePage, handle: { title: "Popmundo Utils" } satisfies RouteHandle },
          ...moduleRoutes,
          { path: "sobre", Component: AboutPage, handle: { title: "Sobre" } satisfies RouteHandle },
          { path: "*", Component: NotFoundPage, handle: { title: "Página não encontrada" } satisfies RouteHandle },
        ],
      },
    ],
  },
];
