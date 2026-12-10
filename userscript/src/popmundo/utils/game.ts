/**
 * Informações do servidor e do jogo: links, Popmundo x The Great Heist, skin e idioma.
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/utils.js, de ilpersi, sob GPL-3.0.
 */

import { qs, type QueryRoot } from "./dom";
import { fetchDocument } from "./fetch";

/** `"ppm"` = Popmundo, `"tgh"` = The Great Heist. */
export type GameCode = "ppm" | "tgh";

/** Skin (tema visual) escolhida pelo jogador nas configurações do jogo. */
export type GameSkin = "dark" | "default" | "retro";

export interface GameLanguage {
  id: number;
  /** Nome do idioma no idioma do próprio jogador (ex.: "Português"). */
  name: string;
}

/* ------------------------------------------------------------------ servidor */

/** Host do servidor atual, ex.: `"91.popmundo.com"`. */
export function getServerHost(): string {
  return window.location.hostname;
}

/**
 * URL absoluta no servidor atual. Garante a barra no início e no fim do caminho,
 * como os links do jogo.
 *
 * @example
 * getServerLink("World/Popmundo.aspx/Character") // "https://91.popmundo.com/World/Popmundo.aspx/Character/"
 */
export function getServerLink(path: string): string {
  let normalized = path.startsWith("/") ? path : `/${path}`;
  if (!normalized.endsWith("/")) normalized += "/";
  return `https://${getServerHost()}${normalized}`;
}

/* ------------------------------------------------------------------ jogo */

/**
 * `true` se a conta logada joga The Great Heist. Lido do tema da página, então descreve
 * a sua conta, não o personagem que você está vendo (para esse, use `parseCharacterGame`).
 */
export function isGreatHeist(root: QueryRoot = document): boolean {
  return qs('img[src*="Crime"]', root) !== null;
}

/** Jogo da conta logada: `"tgh"` (The Great Heist) ou `"ppm"` (Popmundo). */
export function getGameCode(root: QueryRoot = document): GameCode {
  return isGreatHeist(root) ? "tgh" : "ppm";
}

/* ------------------------------------------------------------------ skin */

/**
 * Skin do jogo, descoberta pelo CSS de tema carregado na página.
 *
 * @returns `"dark"`, `"default"`, `"retro"`, ou `null` se não reconhecida.
 */
export function getSkin(root: QueryRoot = document): GameSkin | null {
  const link = qs<HTMLLinkElement>('link[rel="stylesheet"][href*="Theme"][href*="css"]:not([href*="jquery"])', root);
  const href = (link?.getAttribute("href") ?? "").toLowerCase();
  if (href.includes("dark")) return "dark";
  if (href.includes("default")) return "default";
  if (href.includes("retro")) return "retro";
  return null;
}

/** `true` se o jogador usa a skin escura. Útil para ligar o tema `dark` do app. */
export function isDarkSkin(root: QueryRoot = document): boolean {
  return getSkin(root) === "dark";
}

export interface PopupTheme {
  dataTheme: string;
  noDataTheme: string;
  loadingTheme: string;
  color: string;
  fontSize: string;
}

/**
 * Cores e temas para desenhar pop-ups no estilo da skin atual. Com skin desconhecida,
 * devolve valores neutros (fundo transparente, texto preto).
 */
export function getPopupTheme(root: QueryRoot = document): PopupTheme {
  switch (getSkin(root)) {
    case "dark":
      return { dataTheme: "dark", noDataTheme: "dark", loadingTheme: "dark", color: "#fff", fontSize: "11px" };
    case "default":
      return { dataTheme: "default", noDataTheme: "retro", loadingTheme: "retro", color: "#000", fontSize: "11px" };
    case "retro":
      return { dataTheme: "retro", noDataTheme: "retro", loadingTheme: "retro", color: "#000", fontSize: "11px" };
    default:
      return { dataTheme: "transparent", noDataTheme: "transparent", loadingTheme: "transparent", color: "black", fontSize: "11px" };
  }
}

/* ------------------------------------------------------------------ idioma */

const LANGUAGE_SETTINGS_PATH = "/User/Popmundo.aspx/User/LanguageSettings";
/** sessionStorage é compartilhado com a página do jogo, então a chave leva prefixo. */
const LANGUAGE_STORAGE_KEY = "ppm-utils:game-language";

let languagePromise: Promise<GameLanguage | null> | null = null;

/**
 * Lê o idioma selecionado na página de configurações de idioma. Funciona na página atual
 * e num Document vindo de `fetchDocument`.
 *
 * @returns O idioma, ou `null` se a página não tiver o seletor de idioma.
 */
export function parseGameLanguage(root: QueryRoot = document): GameLanguage | null {
  const select = qs<HTMLSelectElement>('select[id$="ddlLanguage"]', root);
  if (!select) return null;

  // Um Document do DOMParser não tem seleção "viva", então caímos no atributo selected.
  const option = qs<HTMLOptionElement>("option:checked", select) ?? qs<HTMLOptionElement>("option[selected]", select);
  if (!option) return null;

  const id = parseInt(option.value, 10);
  const name = (option.textContent ?? "").trim();
  return Number.isFinite(id) && name ? { id, name } : null;
}

/** Idioma guardado no cache da sessão, sem fazer requisição. */
export function getCachedGameLanguage(): GameLanguage | null {
  try {
    const raw = sessionStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<GameLanguage>;
    return typeof value.id === "number" && typeof value.name === "string" ? { id: value.id, name: value.name } : null;
  } catch {
    return null;
  }
}

function cacheGameLanguage(language: GameLanguage): void {
  try {
    sessionStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify(language));
  } catch {
    // sessionStorage indisponível: segue sem cache.
  }
}

/**
 * Idioma do jogo. Ordem: cache da sessão → página atual (se for a de configurações de
 * idioma) → busca a página de configurações (uma requisição, pelo `timedFetch`).
 * Chamadas simultâneas compartilham a mesma busca.
 *
 * @returns O idioma, ou `null` se falhar.
 */
export function getGameLanguage(): Promise<GameLanguage | null> {
  const cached = getCachedGameLanguage();
  if (cached) return Promise.resolve(cached);

  const fromPage = parseGameLanguage(document);
  if (fromPage) {
    cacheGameLanguage(fromPage);
    return Promise.resolve(fromPage);
  }

  languagePromise ??= loadGameLanguage().finally(() => {
    languagePromise = null;
  });
  return languagePromise;
}

async function loadGameLanguage(): Promise<GameLanguage | null> {
  try {
    // O sessionStorage já é o cache, então pulamos o cache em memória do timedFetch.
    const doc = await fetchDocument(getServerLink(LANGUAGE_SETTINGS_PATH), {}, false);
    const language = parseGameLanguage(doc);
    if (!language) throw new Error("Seletor de idioma não encontrado na página de configurações");
    cacheGameLanguage(language);
    return language;
  } catch (error) {
    console.warn("[ppm-utils] Não foi possível obter o idioma do jogo", error);
    return null;
  }
}
