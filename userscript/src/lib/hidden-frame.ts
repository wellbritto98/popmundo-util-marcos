/**
 * Página do jogo num iframe oculto, para ações que só existem como JavaScript da própria
 * página (ex.: o `toggleBookmark` do ícone de marcador do blog), sem uma requisição conhecida
 * que dê para repetir por fetch. Prefira fetch sempre que possível: o iframe carrega a página
 * inteira.
 *
 * - Um iframe novo por chamada, removido no fim (a v1 reaproveitava um e, ao mudar só o hash
 *   da URL, o `load` nunca chegava).
 * - A carga entra na fila do `timedFetch` (`schedule`), como uma requisição.
 * - O script não sobe dentro do iframe (`@noframes`); quem age nele é o código daqui, pelo
 *   `contentDocument` (mesma origem).
 */

import { timedFetch } from "@/popmundo/utils";
import { scopedId } from "@/script";

export interface HiddenFrameOptions {
  signal?: AbortSignal;
  /** Tempo máximo da carga, em ms (padrão 20 s). */
  timeout?: number;
}

function loadFrame(url: string, timeout: number, signal?: AbortSignal): Promise<HTMLIFrameElement> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const frame = document.createElement("iframe");
    frame.id = scopedId(`frame-${Date.now()}`);
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText =
      "position:fixed;left:-10000px;top:-10000px;width:800px;height:600px;border:0;opacity:0;pointer-events:none;";

    const fail = (error: Error) => {
      cleanup();
      frame.remove();
      reject(error);
    };
    const timer = setTimeout(() => fail(new Error(`A página demorou mais de ${timeout / 1000} s para carregar`)), timeout);
    const onAbort = () => fail(new DOMException("Abortado", "AbortError"));
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    frame.addEventListener(
      "load",
      () => {
        cleanup();
        resolve(frame);
      },
      { once: true },
    );
    frame.src = url;
    document.body.append(frame);
  });
}

/**
 * Carrega `url` num iframe oculto, roda `action` com o documento dele e remove o iframe.
 */
export async function withHiddenFrame<T>(
  url: string,
  action: (doc: Document, frame: HTMLIFrameElement) => Promise<T>,
  { signal, timeout = 20_000 }: HiddenFrameOptions = {},
): Promise<T> {
  const frame = await timedFetch.schedule(() => loadFrame(url, timeout, signal));
  try {
    const doc = frame.contentDocument;
    if (!doc) throw new Error("Sem acesso à página do iframe");
    return await action(doc, frame);
  } finally {
    frame.remove();
  }
}

/** Espera `check()` ficar verdadeiro, conferindo a cada 200 ms, até `timeout` ms. */
export async function waitFor(check: () => boolean, timeout = 6000, signal?: AbortSignal): Promise<boolean> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    signal?.throwIfAborted();
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return check();
}
