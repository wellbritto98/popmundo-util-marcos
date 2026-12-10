/**
 * CSS para elementos que o script injeta na página do jogo, fora do shadow root (indicadores
 * nos comentários do blog, coluna de prioridade nos Relacionamentos...).
 *
 * O Tailwind do app só vale dentro do shadow root; o que vai para o DOM da página precisa de
 * CSS próprio, no `<head>` da página. Use classes com `scopedId()` para não colidir com o CSS
 * do jogo nem com outros scripts.
 */

import { scopedId } from "@/script";

/** Põe (ou atualiza) um `<style>` no `<head>` da página. Devolve o elemento. */
export function injectPageStyle(name: string, css: string): HTMLStyleElement {
  const id = scopedId(`style-${name}`);
  let style = document.getElementById(id) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = id;
    (document.head ?? document.documentElement).append(style);
  }
  style.textContent = css;
  return style;
}

export function removePageStyle(name: string): void {
  document.getElementById(scopedId(`style-${name}`))?.remove();
}
