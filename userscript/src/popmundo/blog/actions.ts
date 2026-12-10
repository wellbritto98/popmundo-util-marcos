/**
 * Ações do blog (atualizar listas, seguir, remover) com estado compartilhado entre o painel e o
 * popup dos comentários: uma ação por vez, e os dois mostram qual está em andamento.
 * São ações curtas (2 a 4 requisições), fora do motor de execução.
 */

import { useSyncExternalStore } from "react";
import { notifyError, notifySuccess, SessionLostError } from "@/popmundo/utils";
import { followBlog, unfollowBlog } from "./bookmark";
import { fetchRelations } from "./relations";

export type BlogActionKind = "refresh" | "follow" | "unfollow";

export interface BlogActionState {
  /** Ação em andamento (`id` do personagem, ou `null` para "atualizar"). */
  busy: { kind: BlogActionKind; id: number | null } | null;
  /** Última mensagem (sucesso ou erro), para o painel e o popup. */
  message: { kind: "success" | "error"; text: string } | null;
}

let state: BlogActionState = { busy: null, message: null };
const listeners = new Set<() => void>();

function set(next: BlogActionState): void {
  state = next;
  for (const listener of listeners) listener();
}

export function useBlogAction(): BlogActionState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

function errorText(error: unknown): string {
  if (error instanceof SessionLostError) return "A sessão do jogo caiu. Entre de novo.";
  return error instanceof Error ? error.message : String(error);
}

async function run(kind: BlogActionKind, id: number | null, name: string, task: () => Promise<string>) {
  if (state.busy) return;
  set({ busy: { kind, id }, message: null });
  try {
    const text = await task();
    set({ busy: null, message: { kind: "success", text } });
    if (kind !== "refresh") notifySuccess(text);
  } catch (error) {
    const text = `${name ? `${name}: ` : ""}${errorText(error)}`;
    set({ busy: null, message: { kind: "error", text } });
    notifyError(text);
  }
}

export function refreshBlogRelations(): Promise<void> {
  return run("refresh", null, "", async () => {
    const relations = await fetchRelations();
    return `${relations.followers.length} seguidores e ${relations.bookmarks.length} blogs seguidos.`;
  });
}

export function followBack(id: number, name: string): Promise<void> {
  return run("follow", id, name, async () => {
    const outcome = await followBlog(id);
    return outcome === "already" ? `Você já seguia o blog de ${name}.` : `Agora você segue o blog de ${name}.`;
  });
}

export function unfollow(id: number, name: string): Promise<void> {
  return run("unfollow", id, name, async () => {
    const outcome = await unfollowBlog(id);
    return outcome === "already" ? `O blog de ${name} já não estava nos favoritos.` : `Blog de ${name} removido dos favoritos.`;
  });
}
