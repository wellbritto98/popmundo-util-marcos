/**
 * Importação dos dados do Popmundo Utils v1.x.
 *
 * O script novo não enxerga o storage do gerenciador do antigo (cada script tem o seu), mas
 * a v1 gravava tudo duas vezes, no GM e no `localStorage` da página. Esta função lê essas
 * cópias e grava no storage do script novo.
 *
 * Cada tipo de dado só é importado quando o módulo dele já foi convertido (`ready` em
 * `modules.ts`): até lá o jogador continua usando a v1 para aquele módulo, e ela continua
 * gravando. Depois de importado, cada tipo é marcado por servidor (o `localStorage` é de cada
 * endereço) e não é lido de novo. A mesclagem nunca sobrescreve o que já existe na v2.
 *
 * Não apaga nada do `localStorage`: a v1 pode continuar instalada.
 * Só lê storage local: não faz requisição, então pode rodar ao montar.
 */

import { readValue, writeValue } from "@/lib/storage";
import { log } from "@/utils";
import { type CapturedShow, type InteractionPriority, KEYS } from "./keys";
import { findModule } from "./modules";

const LEGACY = {
  shows: "popmundo_shows_capturados_v1",
  blogTab: "popmundo_utils_blog_tab_v1",
  /** `<meuCharId>-interact-<idDoAlvo>` */
  priority: /^(\d+)-interact-(\d+)$/,
};

const PRIORITIES: readonly InteractionPriority[] = ["friendly", "romance", "skip"];

export interface LegacyImportResult {
  shows: number;
  priorities: number;
  blogTab: boolean;
}

function readLegacy(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function legacyKeys(): string[] {
  try {
    return Object.keys(localStorage);
  } catch {
    return [];
  }
}

/** Caminho + busca da URL: o mesmo show visto por `74.` e `91.popmundo.com` é um só. */
export function showKey(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search;
  } catch {
    return url;
  }
}

function importShows(): number {
  const raw = readLegacy(LEGACY.shows);
  if (!raw) return 0;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return 0;
  }
  if (!Array.isArray(parsed)) return 0;

  const current = readValue<CapturedShow[]>(KEYS.shows(), []);
  const known = new Set(current.map((show) => showKey(show.url)));
  const imported: CapturedShow[] = [];
  for (const item of parsed) {
    if (typeof item !== "object" || item === null || typeof item.url !== "string") continue;
    const key = showKey(item.url);
    if (known.has(key)) continue;
    known.add(key);
    imported.push(item as CapturedShow);
  }
  if (imported.length) writeValue(KEYS.shows(), [...current, ...imported]);
  return imported.length;
}

function importPriorities(): number {
  const byChar = new Map<number, Record<string, InteractionPriority>>();
  for (const key of legacyKeys()) {
    const match = LEGACY.priority.exec(key);
    if (!match) continue;
    const value = readLegacy(key) as InteractionPriority | null;
    if (!value || !PRIORITIES.includes(value)) continue;

    const myCharId = Number(match[1]);
    const entry = byChar.get(myCharId) ?? {};
    entry[match[2]] = value;
    byChar.set(myCharId, entry);
  }

  let count = 0;
  for (const [myCharId, legacy] of byChar) {
    const key = KEYS.interactionPriorities(myCharId);
    const current = readValue<Record<string, InteractionPriority>>(key, {});
    const added = Object.keys(legacy).filter((targetId) => !(targetId in current));
    if (!added.length) continue;
    // O que já foi definido no script novo vale mais que a cópia antiga.
    writeValue(key, { ...legacy, ...current });
    count += added.length;
  }
  return count;
}

function importBlogTab(): boolean {
  const value = readLegacy(LEGACY.blogTab);
  if (value !== "followers" && value !== "oneway") return false;
  if (readValue<string | null>(KEYS.blogTab(), null) !== null) return false;
  writeValue(KEYS.blogTab(), value);
  return true;
}

/** Importa um tipo se o módulo dele estiver pronto e ainda não tiver sido importado aqui. */
function once<T>(kind: string, moduleId: string, run: () => T, empty: T): T {
  if (!findModule(moduleId)?.ready) return empty;
  const flag = KEYS.legacyImport(kind);
  if (readValue(flag, false)) return empty;
  const result = run();
  writeValue(flag, true);
  return result;
}

/** Importa o que estiver pendente neste servidor. Devolve o que foi importado agora. */
export function importLegacyData(): LegacyImportResult {
  const result: LegacyImportResult = {
    shows: once("shows", "capturador_shows", importShows, 0),
    priorities: once("prioridades", "char_interacao", importPriorities, 0),
    blogTab: once("blog-aba", "char_controle_blog", importBlogTab, false),
  };
  if (result.shows || result.priorities || result.blogTab) log("importação da v1", result);
  return result;
}
