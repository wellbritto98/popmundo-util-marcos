/**
 * Dados persistentes do script, no storage do gerenciador (`GM_getValue`/`GM_setValue`).
 *
 * O storage do gerenciador é do script, não da página: o jogo e outros scripts não o veem,
 * e ele é um só para todos os endereços do Popmundo. Há dois escopos de chave:
 *
 * - `"global"` (o padrão): dados e preferências. Os endereços (`74.`, `91.popmundo.com`...)
 *   são tratados como o mesmo jogo; veja `src/popmundo/keys.ts`.
 * - `"server"`: a chave leva o host. Só para o que é de uma origem, como as marcas da
 *   importação da v1 (que lê o `localStorage` daquele endereço).
 *
 * Os valores são gravados como estão (objetos, arrays, números): o gerenciador serializa.
 *
 * O estado de uma execução em andamento não fica aqui, e sim no `sessionStorage` da aba
 * (veja `src/lib/run.ts`), para uma segunda aba não continuar a mesma execução.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { GM_deleteValue, GM_getValue, GM_listValues, GM_setValue } from "$";
import { getServerHost } from "@/popmundo/utils";
import { scopedId } from "@/script";

export type StorageScope = "global" | "server";

/** Chave completa no storage do gerenciador. */
export function storageKey(name: string, scope: StorageScope = "global"): string {
  return scope === "server" ? scopedId(`${getServerHost()}:${name}`) : scopedId(name);
}

/** Lê um valor; devolve `fallback` se a chave não existe. */
export function readValue<T>(key: string, fallback: T): T {
  const value = GM_getValue<T | undefined>(key, undefined);
  return value === undefined ? fallback : value;
}

const listeners = new Map<string, Set<() => void>>();

function emit(key: string): void {
  for (const listener of listeners.get(key) ?? []) listener();
}

/** Avisa quando o script grava a chave (nesta aba). Devolve a função que cancela. */
export function subscribeValue(key: string, listener: () => void): () => void {
  const set = listeners.get(key) ?? new Set();
  set.add(listener);
  listeners.set(key, set);
  return () => set.delete(listener);
}

export function writeValue<T>(key: string, value: T): void {
  GM_setValue(key, value);
  emit(key);
}

export function removeValue(key: string): void {
  GM_deleteValue(key);
  emit(key);
}

/** Chaves gravadas pelo script, opcionalmente só as que começam com `prefix`. */
export function listKeys(prefix = ""): string[] {
  return GM_listValues().filter((key) => key.startsWith(prefix));
}

/**
 * `useState` gravado no storage do gerenciador. Lê ao montar, grava a cada mudança e acompanha
 * o que o script gravar na mesma chave em outro lugar desta aba (uma tarefa do motor, por
 * exemplo). Não acompanha mudanças feitas em outra aba.
 */
export function usePersistedState<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readValue(key, fallback));
  // `fallback` costuma ser um literal novo a cada render: guarda o primeiro.
  const fallbackRef = useRef(fallback);
  useEffect(() => subscribeValue(key, () => setValue(readValue(key, fallbackRef.current))), [key]);
  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === "function" ? (next as (prev: T) => T)(readValue(key, fallbackRef.current)) : next;
      writeValue(key, resolved);
    },
    [key],
  );
  return [value, update];
}
