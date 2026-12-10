/** Estado do popup de ação aberto por um indicador de comentário (o componente é `BlogPopup`). */

import { useSyncExternalStore } from "react";

export interface BlogPopupTarget {
  id: number;
  name: string;
  /** Elemento clicado, na página do jogo: o popup se posiciona ao lado dele. */
  anchor: HTMLElement;
}

let target: BlogPopupTarget | null = null;
const listeners = new Set<() => void>();

function set(next: BlogPopupTarget | null): void {
  target = next;
  for (const listener of listeners) listener();
}

export function openBlogPopup(next: BlogPopupTarget): void {
  set(target?.anchor === next.anchor ? null : next);
}

export function closeBlogPopup(): void {
  set(null);
}

export function useBlogPopup(): BlogPopupTarget | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => target,
  );
}
