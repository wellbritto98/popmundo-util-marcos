/**
 * Banda - Capturador de shows: busca as páginas de detalhes pela fila do `timedFetch` (a v1
 * navegava a aba de página em página) e grava cada show. Um passo por show.
 *
 * Dois modos:
 * - `list`: uma lista fixa de URLs (o intervalo escolhido na lista de shows passados/próximos);
 * - `walk`: a partir de um show, segue os links « (anteriores) ou » (seguintes) até `limit`
 *   shows ou até acabar. Vai além dos shows que a página de lista mostra.
 *
 * Capturar o mesmo show de novo só atualiza o registro, então retomar depois de um
 * recarregamento é seguro.
 */

import type { StepContext } from "@/lib/run";
import { registerRun } from "@/lib/run";
import { loadPage, notifySuccess, renderGameScripts } from "@/popmundo/utils";
import { parseShowDetails } from "./parse";
import { upsertShow } from "./store";

export const SHOW_CAPTURE_ID = "capturador_shows";

export type ShowCaptureState =
  | { mode: "list"; urls: string[]; index: number; captured: number; added: number }
  | {
      mode: "walk";
      /** Próximo show a capturar; `null` quando acabou. */
      nextUrl: string | null;
      direction: "previous" | "next";
      limit: number;
      captured: number;
      added: number;
    };

function finish(state: ShowCaptureState, ctx: StepContext, reason: string) {
  const summary = `Captura de shows: ${state.captured} capturado(s), ${state.added} novo(s). ${reason}`;
  ctx.message(summary);
  notifySuccess(summary);
  return { state, done: true };
}

async function step(state: ShowCaptureState, ctx: StepContext) {
  const url = state.mode === "list" ? state.urls[state.index] : state.nextUrl;
  const total = state.mode === "list" ? state.urls.length : state.limit;
  if (!url) return finish(state, ctx, "Não há mais shows nessa direção.");

  ctx.message(`Show ${state.captured + 1}/${total}...`);
  const page = await loadPage(url, { signal: ctx.signal, transformHtml: renderGameScripts });
  const details = parseShowDetails(page.doc, url);
  const added = upsertShow(details.show);
  ctx.log(
    `${details.show.horario || "?"} · ${details.show.local || "?"} (${details.show.cidade || "?"})${added ? "" : " · atualizado"}`,
    "success",
  );

  const counts = { captured: state.captured + 1, added: state.added + (added ? 1 : 0) };
  ctx.progress(counts.captured, total);

  if (state.mode === "list") {
    const next = { ...state, ...counts, index: state.index + 1 };
    return next.index >= next.urls.length ? finish(next, ctx, "Intervalo completo.") : { state: next };
  }

  const nextUrl = state.direction === "previous" ? details.previousUrl : details.nextUrl;
  const next = { ...state, ...counts, nextUrl };
  if (next.captured >= next.limit) return finish(next, ctx, "Quantidade pedida alcançada.");
  if (!nextUrl) return finish(next, ctx, "Não há mais shows nessa direção.");
  return { state: next };
}

export const showCaptureTask = registerRun<ShowCaptureState>({
  id: SHOW_CAPTURE_ID,
  title: "Captura de shows",
  describe: (state) => `show ${state.captured + 1}`,
  step,
});
