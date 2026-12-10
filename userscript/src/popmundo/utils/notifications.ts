/**
 * Barra de notificações nativa do jogo (`#notifications`).
 *
 * As notificações são criadas no DOM da página, com as classes do jogo
 * (`notification-real notification-success|error|normal`), então aparecem com o visual
 * do Popmundo, fora do app.
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/notifications.js (classe Notifications), de ilpersi, sob GPL-3.0.
 * Diferença: aqui o texto vem antes do id (`notifySuccess(texto, id)`).
 */

import { qs, qsa } from "./dom";
import { timedFetch, type TimedFetch } from "./fetch";

export type NotificationLevel = "success" | "error" | "normal";

export interface PageNotification {
  status: NotificationLevel;
  text: string;
}

const CLASS_PREFIX = "notification-";

/** Procurado a cada chamada: a barra pode não existir ainda quando o script carrega. */
function getContainer(): HTMLElement | null {
  return document.getElementById("notifications");
}

/**
 * Mostra uma notificação na barra do jogo. Sem barra na página, cai num `alert()`.
 *
 * @returns O div criado, ou `null` se caiu no `alert()`.
 */
export function notify(level: NotificationLevel, text: string, id?: string): HTMLDivElement | null {
  const container = getContainer();
  if (!container) {
    alert(text);
    return null;
  }

  const div = document.createElement("div");
  div.className = `notification-real ${CLASS_PREFIX}${level}`;
  if (id) div.id = id;
  div.textContent = text;
  container.appendChild(div);
  return div;
}

/** Notificação verde. */
export function notifySuccess(text: string, id?: string): HTMLDivElement | null {
  return notify("success", text, id);
}

/** Notificação vermelha. */
export function notifyError(text: string, id?: string): HTMLDivElement | null {
  return notify("error", text, id);
}

/** Notificação cinza. */
export function notifyNormal(text: string, id?: string): HTMLDivElement | null {
  return notify("normal", text, id);
}

/** Esconde (display: none) as notificações visíveis, sem removê-las. */
export function hideAllNotifications(): void {
  for (const div of notificationDivs()) div.style.display = "none";
}

/** Remove todas as notificações da barra. */
export function clearNotifications(): void {
  getContainer()?.replaceChildren();
}

/**
 * Textos das notificações na barra.
 *
 * @param level Filtra por nível; omitido = todas.
 * @param ignoreLoading Pula o div `notification-loading`.
 */
export function getNotificationsText(level?: NotificationLevel, ignoreLoading = false): string[] {
  const wanted = level ? `${CLASS_PREFIX}${level}` : CLASS_PREFIX;
  return notificationDivs()
    .filter((div) => !(ignoreLoading && div.className.includes(`${CLASS_PREFIX}loading`)))
    .filter((div) => div.className.includes(wanted))
    .map((div) => div.textContent ?? "");
}

/**
 * `true` se o jogo ainda está carregando as notificações. Não é 100% confiável: sem
 * notificações, o div `notification-loading` continua lá. Use junto com um polling.
 */
export function areNotificationsLoading(): boolean {
  return qs("div.notification-loading") !== null && getNotificationsText(undefined, true).length === 0;
}

/**
 * Pergunta ao servidor a notificação mais recente da página (POST em
 * `/WebServices/A/Open.asmx/GetPageNotifications`). Útil depois de uma ação feita por
 * `fetch`, para saber se deu certo. Faz uma requisição, sem cache.
 */
export async function fetchPageNotification(fetcher: TimedFetch = timedFetch): Promise<PageNotification> {
  try {
    const responseText = await fetcher.fetch(
      "/WebServices/A/Open.asmx/GetPageNotifications",
      {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ ts: String(Date.now()) }),
      },
      false,
    );
    const wrapper = JSON.parse(responseText) as { d: unknown };
    const raw: unknown = typeof wrapper.d === "string" ? JSON.parse(wrapper.d) : wrapper.d;
    // A API devolve uma lista; a última é a mais recente.
    const item = (Array.isArray(raw) ? raw[raw.length - 1] : raw) as { Status?: number; Text?: string } | null | undefined;
    if (!item || typeof item !== "object") return { status: "normal", text: "" };

    const status: NotificationLevel = item.Status === 0 ? "normal" : item.Status === 1 ? "success" : "error";
    return { status, text: item.Text ?? "" };
  } catch {
    return { status: "error", text: "Erro ao buscar as notificações" };
  }
}

function notificationDivs(): HTMLDivElement[] {
  const container = getContainer();
  return container ? qsa<HTMLDivElement>(":scope > div", container) : [];
}
