/**
 * Dados persistentes do script, no storage do gerenciador (`GM_getValue`/`GM_setValue`).
 *
 * O storage do gerenciador é do script, não da página: o jogo e outros scripts não o veem,
 * e ele é um só para todos os servidores do Popmundo. Por isso há dois escopos de chave:
 *
 * - `"global"`: preferências que valem em qualquer servidor (aba ativa, opções da UI).
 * - `"server"`: dados que pertencem a um servidor (shows, prioridades por personagem). A
 *   chave leva o host (`74.popmundo.com`), para dois servidores não se misturarem.
 *
 * Os valores são gravados como estão (objetos, arrays, números): o gerenciador serializa.
 *
 * O estado de uma execução em andamento não fica aqui, e sim no `sessionStorage` da aba
 * (veja `src/lib/run.ts`), para uma segunda aba não continuar a mesma execução.
 */

import { useCallback, useState } from "react";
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

export function writeValue<T>(key: string, value: T): void {
  GM_setValue(key, value);
}

export function removeValue(key: string): void {
  GM_deleteValue(key);
}

/** Chaves gravadas pelo script, opcionalmente só as que começam com `prefix`. */
export function listKeys(prefix = ""): string[] {
  return GM_listValues().filter((key) => key.startsWith(prefix));
}

/**
 * `useState` gravado no storage do gerenciador. Lê uma vez ao montar e grava a cada mudança.
 * Não acompanha mudanças feitas em outra aba enquanto o componente está montado.
 */
export function usePersistedState<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readValue(key, fallback));
  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (prev: T) => T)(prev) : next;
        writeValue(key, resolved);
        return resolved;
      });
    },
    [key],
  );
  return [value, update];
}
