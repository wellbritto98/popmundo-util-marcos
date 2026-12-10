/**
 * Utilidades genéricas.
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/utils.js, de ilpersi, sob GPL-3.0.
 */

/** Espera `ms` milissegundos. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Repete os elementos do iterável para sempre: cycle("ABC") → A B C A B C ...
 * Use com `for...of` + `break`, ou chamando `.next()`.
 */
export function* cycle<T>(iterable: Iterable<T>): Generator<T, never> {
  const items = Array.from(iterable);
  if (items.length === 0) throw new Error("cycle() precisa de um iterável com elementos");
  while (true) {
    yield* items;
  }
}

/**
 * Embaralha um array (Fisher-Yates).
 *
 * @param copy `true` (padrão) devolve uma cópia rasa; `false` embaralha o próprio array.
 */
export function shuffle<T>(items: T[], copy = true): T[] {
  const result = copy ? [...items] : items;
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
