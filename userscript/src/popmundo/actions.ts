/**
 * Ação de "um botão numa página do jogo", feita em segundo plano: abre a página, acha o botão,
 * clica (POST do formulário) e confere o resultado. Base da manutenção da banda e da companhia.
 *
 * Sem o botão na página não há nada a fazer (o jogo só mostra "Consertar tudo" quando há
 * conserto pendente), e isso não é erro. Depois do clique, o resultado vem de duas fontes:
 * o botão sumiu da página devolvida, e a notificação que o jogo mostraria (`fetchPageNotification`).
 *
 * Pode ser repetida com segurança depois de um recarregamento: ela sempre relê a página, e se
 * o POST anterior já tiver chegado, o botão não estará mais lá.
 */

import { clickButton, fetchPageNotification, type GamePage, gamePageUrl, loadPage } from "@/popmundo/utils";

export type ActionOutcome = "done" | "nothing" | "uncertain" | "error";

export interface ActionResult {
  outcome: ActionOutcome;
  /** Texto da notificação do jogo, quando houver. */
  message: string;
}

export interface ButtonAction {
  /** Caminho da página, a partir de `/World/Popmundo.aspx/...`. */
  path: string;
  findButton(doc: Document): HTMLInputElement | HTMLButtonElement | null;
  /**
   * Prepara o formulário antes do clique (escolher uma opção, por exemplo). Lance um erro para
   * abortar sem enviar nada.
   */
  prepare?(page: GamePage): void;
}

export async function runButtonAction(action: ButtonAction, signal: AbortSignal): Promise<ActionResult> {
  const page = await loadPage(gamePageUrl(action.path), { signal });
  const button = action.findButton(page.doc);
  if (!button) return { outcome: "nothing", message: "" };

  action.prepare?.(page);
  const after = await clickButton(page, button, {}, { signal });

  signal.throwIfAborted();
  const notification = await fetchPageNotification();
  const stillThere = action.findButton(after.doc) !== null;
  // "Erro ao buscar as notificações" é a leitura que falhou, não recusa do jogo.
  if (notification.status === "error" && notification.text && notification.text !== "Erro ao buscar as notificações") {
    return { outcome: "error", message: notification.text };
  }
  return { outcome: stillThere ? "uncertain" : "done", message: notification.text };
}

/** Primeiro elemento que casa com algum dos seletores, na ordem. */
export function firstMatch<T extends Element>(doc: ParentNode, selectors: string[]): T | null {
  for (const selector of selectors) {
    const found = doc.querySelector<T>(selector);
    if (found) return found;
  }
  return null;
}
