/**
 * Requisições ao servidor do Popmundo com intervalo mínimo e cache.
 *
 * O Popmundo limita o número de requisições e desconecta quem passa do limite.
 * Toda requisição do script deve passar por `timedFetch` (ou `fetchText`/`fetchDocument`),
 * que enfileira as chamadas, espera `delay` ms entre uma e outra e guarda as respostas de GET
 * em cache.
 *
 * A fila é da página, não do script: todos os scripts que usam esta lib na mesma página
 * (por exemplo, dois scripts feitos com este template) dividem a mesma fila, o mesmo
 * intervalo e o mesmo cache, guardados em `window.__ppmUtilsFetchQueue_v1__`. Assim, dois
 * scripts juntos não passam do ritmo de um. Isso vale entre scripts que rodam no contexto
 * da página (`grant: "none"`, o padrão do template, e o modo dev). Com grants, o script usa
 * `unsafeWindow`, mas o compartilhamento com scripts de outro contexto não é garantido.
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/utils.js (classe TimedFetch), de ilpersi, sob GPL-3.0.
 */

import { sleep } from "./misc";

/**
 * Estado da fila. O formato é um contrato entre scripts que podem ter versões diferentes
 * desta lib: para mudar o formato, troque a versão na chave abaixo.
 */
interface FetchQueueState {
  delay: number;
  lastCall: number;
  queue: Promise<unknown>;
  cache: Map<string, string>;
}

const SHARED_STATE_KEY = "__ppmUtilsFetchQueue_v1__";

// Existe só em scripts com grants (sandbox); com `grant: "none"` e no dev, `window` já é a página.
declare const unsafeWindow: Window | undefined;

function createState(): FetchQueueState {
  return { delay: 750, lastCall: 0, queue: Promise.resolve(), cache: new Map() };
}

function getSharedState(): FetchQueueState {
  const page = (typeof unsafeWindow !== "undefined" ? unsafeWindow : window) as unknown as Record<string, unknown>;
  const existing = page[SHARED_STATE_KEY] as FetchQueueState | undefined;
  if (existing) return existing;

  const state = createState();
  // Não enumerável, para não aparecer em loops sobre o window da página.
  Object.defineProperty(page, SHARED_STATE_KEY, { value: state, configurable: true });
  return state;
}

/** Resposta de `timedFetch.request`. */
export interface PageResponse {
  text: string;
  /** URL final, depois dos redirecionamentos. */
  url: string;
  status: number;
  ok: boolean;
  redirected: boolean;
}

export class TimedFetch {
  #state: FetchQueueState;

  /**
   * @param shared `true` (padrão) usa a fila da página, dividida com os outros scripts.
   *   `false` cria uma fila só desta instância; use apenas em testes.
   */
  constructor(shared = true) {
    this.#state = shared ? getSharedState() : createState();
  }

  /**
   * Intervalo mínimo entre o fim de uma requisição e o início da próxima, em ms.
   * Na fila compartilhada, mudar o valor afeta todos os scripts da página.
   */
  get delay(): number {
    return this.#state.delay;
  }

  set delay(ms: number) {
    this.#state.delay = ms;
  }

  /**
   * Põe uma chamada na fila: espera a vez e o intervalo mínimo, roda, e marca o fim.
   * As chamadas rodam uma de cada vez, na ordem em que foram feitas.
   */
  #enqueue<T>(run: () => Promise<T>): Promise<T> {
    const state = this.#state;
    const timed = async (): Promise<T> => {
      const wait = state.delay - (Date.now() - state.lastCall);
      if (wait > 0) await sleep(wait);
      try {
        return await run();
      } finally {
        state.lastCall = Date.now();
      }
    };
    const result = state.queue.then(timed, timed);
    state.queue = result.catch(() => undefined);
    return result;
  }

  /**
   * Faz a requisição e devolve o corpo como texto. Rejeita se o status não for 2xx.
   *
   * @param useCache Lê e grava o cache em memória (chave: método + URL). Padrão: só para
   *   GET. Use `false` também em GETs que precisam de resposta nova (uma página cujo
   *   formulário vai ser enviado, por exemplo).
   */
  fetch(resource: string | URL, options: RequestInit = {}, useCache?: boolean): Promise<string> {
    const state = this.#state;
    const method = (options.method ?? "GET").toUpperCase();
    const cacheable = useCache ?? method === "GET";
    const key = `${method}:${resource.toString()}`;
    const cached = cacheable ? state.cache.get(key) : undefined;
    if (cached !== undefined) return Promise.resolve(cached);

    return this.#enqueue(async () => {
      // Uma chamada anterior na fila pode ter buscado a mesma URL.
      const cachedNow = cacheable ? state.cache.get(key) : undefined;
      if (cachedNow !== undefined) return cachedNow;

      const response = await fetch(resource, options);
      if (!response.ok) throw new Error(`Bad response status: ${response.status}`);
      const text = await response.text();
      if (cacheable) state.cache.set(key, text);
      return text;
    });
  }

  /**
   * Como `fetch`, mas sem cache e devolvendo também a URL final (depois dos redirecionamentos)
   * e o status. Use em fluxos que precisam saber onde a resposta caiu: o envio de um
   * formulário, uma ação que redireciona, ou detectar que a sessão caiu no login.
   * Não rejeita em status fora de 2xx: confira `ok`. Com `options.signal` abortado, rejeita sem
   * enviar, mesmo que já estivesse na fila.
   */
  request(resource: string | URL, options: RequestInit = {}): Promise<PageResponse> {
    return this.#enqueue(async () => {
      // Abortado enquanto esperava na fila: não envia (importante para POSTs de ações).
      options.signal?.throwIfAborted();
      const response = await fetch(resource, options);
      return {
        text: await response.text(),
        url: response.url || resource.toString(),
        status: response.status,
        ok: response.ok,
        redirected: response.redirected,
      };
    });
  }

  /**
   * Roda `task` na vez da fila, com o mesmo intervalo mínimo das requisições. Para cargas que
   * não passam por `fetch` mas pesam no servidor igual (uma página carregada num iframe).
   */
  schedule<T>(task: () => Promise<T>): Promise<T> {
    return this.#enqueue(task);
  }

  /**
   * Esvazia o cache inteiro, ou só a entrada de uma URL (GET por padrão).
   * Na fila compartilhada, o cache é de todos os scripts da página.
   */
  clearCache(resource?: string | URL, method = "GET"): void {
    if (resource === undefined) this.#state.cache.clear();
    else this.#state.cache.delete(`${method.toUpperCase()}:${resource.toString()}`);
  }

  get cacheSize(): number {
    return this.#state.cache.size;
  }
}

/** Instância do script, ligada à fila compartilhada da página. */
export const timedFetch = new TimedFetch();

/** Busca uma URL pela fila do `timedFetch` e devolve o HTML como texto. */
export function fetchText(resource: string | URL, options?: RequestInit, useCache?: boolean): Promise<string> {
  return timedFetch.fetch(resource, options, useCache);
}

/** Transforma HTML em um `Document` (sem executar scripts nem carregar imagens). */
export function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

/**
 * Busca uma página do jogo e devolve um `Document` pronto para `qs`/`qsa`.
 *
 * @example
 * const doc = await fetchDocument(getServerLink("/World/Popmundo.aspx/Character"));
 * const name = qsText("h2", doc);
 */
export async function fetchDocument(resource: string | URL, options?: RequestInit, useCache?: boolean): Promise<Document> {
  return parseHtml(await fetchText(resource, options, useCache));
}
