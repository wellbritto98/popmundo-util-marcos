/**
 * Identidade deste script, definida em `vite.config.ts` (SCRIPT_ID e SCRIPT_NAME)
 * e injetada no build pelo `define` do Vite.
 *
 * Use SCRIPT_ID para qualquer coisa que fica na página e pode colidir com outro
 * script feito com o mesmo template: ids de elementos, chaves de storage, eventos.
 */

declare const __SCRIPT_ID__: string;
declare const __SCRIPT_NAME__: string;
declare const __SCRIPT_VERSION__: string;

/** Id único do script, em kebab-case. */
export const SCRIPT_ID: string = __SCRIPT_ID__;

/** Nome do script no gerenciador de userscripts. */
export const SCRIPT_NAME: string = __SCRIPT_NAME__;

/** Versão do script (a mesma do header). */
export const SCRIPT_VERSION: string = __SCRIPT_VERSION__;

/** Id prefixado com o do script, para elementos e chaves que ficam na página. */
export function scopedId(name: string): string {
  return `${SCRIPT_ID}-${name}`;
}
