import { SCRIPT_NAME } from "./script";

/**
 * console.log com o nome do script como prefixo.
 */
export function log(...args: unknown[]) {
  console.log(`%c[${SCRIPT_NAME}]`, "color: purple; font-weight: bold", ...args);
}
