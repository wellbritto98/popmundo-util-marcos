import type { RouteObject } from "react-router";
import { CharacterPage, characterLoader } from "@/pages/character";
import { HomePage } from "@/pages/home";
import { UtilsDemoPage } from "@/pages/utils-demo";
import { AppShell, type RouteHandle } from "./app-shell";
import { NotFoundPage, PageLoading, RouteError } from "./route-states";

/**
 * Páginas do app. Para criar uma página: um componente em `src/pages/`, uma entrada em
 * `children` com `path`, `Component` e `handle.title`, e um `<AppLink to="...">` para ela.
 *
 * `loader` roda antes da página aparecer e pode buscar dados do jogo, sempre pelo
 * `timedFetch` (`fetchDocument`/`fetchText` de `@/popmundo/utils`).
 */
export const routes: RouteObject[] = [
  {
    path: "/",
    Component: AppShell,
    children: [
      {
        // Rota sem caminho só para o ErrorBoundary: o erro aparece dentro do layout.
        ErrorBoundary: RouteError,
        children: [
          { index: true, Component: HomePage, handle: { title: "Início" } satisfies RouteHandle },
          {
            path: "personagem",
            Component: CharacterPage,
            loader: characterLoader,
            HydrateFallback: PageLoading,
            handle: { title: "Meu personagem" } satisfies RouteHandle,
          },
          { path: "utils", Component: UtilsDemoPage, handle: { title: "Teste das utils" } satisfies RouteHandle },
          { path: "*", Component: NotFoundPage, handle: { title: "Página não encontrada" } satisfies RouteHandle },
        ],
      },
    ],
  },
];
