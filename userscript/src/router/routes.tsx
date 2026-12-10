import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import { AboutPage } from "@/pages/about";
import { BandMaintenancePage } from "@/pages/band-maintenance";
import { BlogControlPage } from "@/pages/blog-control";
import { CompanyMaintenancePage } from "@/pages/company-maintenance";
import { HomePage } from "@/pages/home";
import { ModulePendingPage } from "@/pages/module-pending";
import { ShowCapturePage } from "@/pages/show-capture";
import { TravelPage } from "@/pages/travel";
import { MODULES } from "@/popmundo/modules";
import { AppShell, type RouteHandle } from "./app-shell";
import { NotFoundPage, RouteError } from "./route-states";

/**
 * Página de cada módulo convertido. Ao converter um módulo, ponha a página aqui e marque
 * `ready: true` em `src/popmundo/modules.ts`; os outros mostram `ModulePendingPage`.
 *
 * Nenhuma página faz requisição ao abrir: só depois de um clique (veja CLAUDE.md).
 */
const MODULE_PAGES: Record<string, ComponentType> = {
  manutencao_banda: BandMaintenancePage,
  companhia: CompanyMaintenancePage,
  capturador_shows: ShowCapturePage,
  char_controle_blog: BlogControlPage,
  assistente_viagem: TravelPage,
};

const moduleRoutes: RouteObject[] = MODULES.map((module) => {
  const Page = module.ready ? MODULE_PAGES[module.id] : undefined;
  return {
    path: module.path.slice(1),
    element: Page ? <Page /> : <ModulePendingPage moduleId={module.id} />,
    handle: { title: module.title } satisfies RouteHandle,
  };
});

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
