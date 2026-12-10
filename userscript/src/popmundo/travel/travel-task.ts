/**
 * Char - Assistente de viagem: jato VIP, voo padrão ou outros veículos, por fetch, sem
 * navegar a aba. Compra direto, sem confirmação (decisão do usuário), mas só com tudo casando
 * exatamente: cidade, dia e hora por valor dos selects, nunca por texto parcial (a v1 podia
 * trocar 00:00 por 10:00).
 *
 * Páginas reais (dez/2026, HTML salvo em `paginas-jogo/`):
 * - Jato: `/City/PrivateJet/<destino>` (a origem é a cidade do personagem). Caixa da passagem
 *   (`div.box table.data`: partida, chegada, duração, classe, preço), checkboxes `chkBringBand`,
 *   `chkKids`, `chkGroupies`, `chkSleep`, `chkFlirt`, `chkMovie` e o botão `btnPurchaseTicket`.
 *   Para a própria cidade não há passagem nem botão.
 * - Voo padrão: `/City/BookFlight/<cidade>`: selects sem postback `ddlFromCity` e `ddlToCity`
 *   (valor = id da cidade), `ddlDays` (`AAAA-MM-DD`), `ddlHours` (`06:00:00` a `21:00:00`, de 3 em
 *   3 h) e `btnShowFlightInfo`; a resposta traz a passagem e `btnBookFlight`.
 * - Outros veículos: `/City/RoadTrip/<destino>`: uma caixa por veículo (`h2` com o nome, a
 *   duração em `strong`) com o botão `repVehicles$ctlNN$btnRoadTrip`. A viagem começa na hora.
 * - A cidade atual: `/City` sem id abre a cidade do personagem; o id está nos links do menu.
 *
 * Um passo só por viagem. Se a página recarregar no meio (`ctx.interrupted`), não reenvia nada:
 * a compra pode ter chegado ao servidor.
 */

import type { StepContext } from "@/lib/run";
import { registerRun } from "@/lib/run";
import {
  clickButton,
  fetchPageNotification,
  type GamePage,
  gamePageUrl,
  loadPage,
  notifySuccess,
  qs,
  qsa,
  selectOption,
} from "@/popmundo/utils";
import { cityName } from "./cities";

export const TRAVEL_ID = "assistente_viagem";

export const JET_OPTIONS = {
  bringBand: { field: "chkBringBand", label: "Levar os membros da banda que estão na cidade", special: false },
  bringKids: { field: "chkKids", label: "Levar as crianças que estão na cidade", special: false },
  groupies: { field: "chkGroupies", label: "Convidar groupies / conversar com fãs", special: true },
  sleep: { field: "chkSleep", label: "Dormir durante o voo", special: true },
  flirt: { field: "chkFlirt", label: "Fraternizar com o(a) comissário(a)", special: true },
  movie: { field: "chkMovie", label: "Ver um filme", special: true },
} as const;
export type JetOption = keyof typeof JET_OPTIONS;
/** O jogo pede duas opções especiais. */
export const MAX_SPECIAL_OPTIONS = 2;

export const FLIGHT_HOURS = ["06:00:00", "09:00:00", "12:00:00", "15:00:00", "18:00:00", "21:00:00"];

export type TravelRequest =
  | { mode: "jet"; to: number; options: JetOption[] }
  | { mode: "flight"; from: number | null; to: number; day: string; hour: string }
  | { mode: "vehicle"; to: number; vehicleButton: string; vehicleName: string };

export interface TravelState {
  request: TravelRequest;
}

/** Id da cidade atual pelo link do menu da página da cidade (`/City/BookFlight/<id>`). */
export async function findCurrentCityId(signal?: AbortSignal): Promise<number> {
  const page = await loadPage(gamePageUrl("/World/Popmundo.aspx/City"), { signal });
  const link = qs<HTMLAnchorElement>('a[href*="/City/BookFlight/"], a[href*="/City/PrivateJet/"]', page.doc);
  const id = /\/City\/\w+\/(\d+)/.exec(link?.getAttribute("href") ?? "")?.[1];
  if (!id) throw new Error("Não achei a cidade atual do personagem");
  return Number(id);
}

/** Linhas `rótulo | valor` da caixa da passagem (o primeiro `div.box table.data` fora da lista de voos). */
export function readTicket(doc: Document): { duration: string; price: string } | null {
  const table = qsa("#ppm-content div.box table.data", doc).find((element) => element.id !== "tabletravels");
  if (!table) return null;
  const rows = qsa("tr", table)
    .map((tr) => Array.from(tr.querySelectorAll("td")))
    .filter((cells) => cells.length >= 2)
    .map((cells) => (cells[1].textContent ?? "").replace(/\s+/g, " ").trim());
  return { duration: rows[2] ?? "", price: rows[4] ?? rows[rows.length - 1] ?? "" };
}

export interface Vehicle {
  button: string;
  name: string;
  hours: string;
}

/** Veículos oferecidos na página `/City/RoadTrip/<destino>`. */
export function parseVehicles(doc: Document): Vehicle[] {
  return qsa<HTMLInputElement>('input[name$="btnRoadTrip"]', doc).map((button) => {
    const box = button.closest(".box");
    return {
      button: button.name,
      name: (box?.querySelector("h2")?.textContent ?? "Veículo").replace(/\s+/g, " ").trim(),
      hours: (box?.querySelector("strong")?.textContent ?? "").trim(),
    };
  });
}

function field<T extends Element>(doc: Document, suffix: string): T {
  const element = qs<T>(`[name$="${suffix}"]`, doc);
  if (!element) throw new Error(`Campo ${suffix} não encontrado na página`);
  return element;
}

/** Texto que `fetchPageNotification` devolve quando a própria leitura falhou (não é recusa do jogo). */
const NOTIFICATION_FETCH_FAILED = "Erro ao buscar as notificações";

/** Mensagem do jogo depois da compra; recusa do jogo vira erro. */
async function gameMessage(): Promise<string> {
  const notification = await fetchPageNotification();
  if (notification.status !== "error") return notification.text;
  if (notification.text && notification.text !== NOTIFICATION_FETCH_FAILED) throw new Error(`O jogo recusou: ${notification.text}`);
  return "";
}

async function buyJet(request: Extract<TravelRequest, { mode: "jet" }>, ctx: StepContext): Promise<string> {
  const page = await loadPage(gamePageUrl(`/World/Popmundo.aspx/City/PrivateJet/${request.to}`), { signal: ctx.signal });
  const button = qs<HTMLInputElement>('input[name$="btnPurchaseTicket"]', page.doc);
  const ticket = readTicket(page.doc);
  if (!button || !ticket) {
    throw new Error(`Sem passagem de jato para ${cityName(request.to)} (você já está lá, ou o personagem não é VIP)`);
  }
  ctx.log(`Jato para ${cityName(request.to)}: ${ticket.duration}, ${ticket.price}`);
  for (const option of request.options) {
    field<HTMLInputElement>(page.doc, JET_OPTIONS[option].field).checked = true;
  }
  await clickButton(page, button, {}, { signal: ctx.signal });
  const message = await gameMessage();
  return `Jato fretado para ${cityName(request.to)} (${ticket.price}).${message ? ` ${message}` : ""}`;
}

async function buyFlight(request: Extract<TravelRequest, { mode: "flight" }>, ctx: StepContext): Promise<string> {
  const from = request.from ?? (await findCurrentCityId(ctx.signal));
  const page = await loadPage(gamePageUrl(`/World/Popmundo.aspx/City/BookFlight/${from}`), { signal: ctx.signal });
  const choices: [string, string, string][] = [
    ["ddlFromCity", String(from), `partida ${cityName(from)}`],
    ["ddlDays", request.day, `dia ${request.day}`],
    ["ddlHours", request.hour, `hora ${request.hour.slice(0, 5)}`],
    ["ddlToCity", String(request.to), `destino ${cityName(request.to)}`],
  ];
  for (const [suffix, value, label] of choices) {
    if (!selectOption(field<HTMLSelectElement>(page.doc, suffix), { value })) {
      throw new Error(`O jogo não oferece ${label}`);
    }
  }
  const info: GamePage = await clickButton(page, field<HTMLInputElement>(page.doc, "btnShowFlightInfo"), {}, { signal: ctx.signal });
  const book = qs<HTMLInputElement>('input[name$="btnBookFlight"]', info.doc);
  const ticket = readTicket(info.doc);
  if (!book) {
    const reason = (await fetchPageNotification()).text;
    throw new Error(`O jogo não ofereceu a passagem${reason ? `: ${reason}` : ""}`);
  }
  // A compra posta o formulário da resposta: reaplica as escolhas nos selects que ela tiver, para
  // nunca comprar com o que a página trouxer por padrão (outro dia, outro destino).
  for (const [suffix, value, label] of choices) {
    const select = qs<HTMLSelectElement>(`select[name$="${suffix}"]`, info.doc);
    if (select && !selectOption(select, { value })) throw new Error(`A passagem não oferece mais ${label}; nada foi comprado`);
  }
  if (ticket) ctx.log(`Voo ${cityName(from)} → ${cityName(request.to)}: ${ticket.duration}, ${ticket.price}`);
  await clickButton(info, book, {}, { signal: ctx.signal });
  const message = await gameMessage();
  const when = `${request.day.split("-").reverse().join("/")} ${request.hour.slice(0, 5)}`;
  return `Passagem comprada: ${cityName(from)} → ${cityName(request.to)}, ${when}${ticket ? ` (${ticket.price})` : ""}.${message ? ` ${message}` : ""}`;
}

async function roadTrip(request: Extract<TravelRequest, { mode: "vehicle" }>, ctx: StepContext): Promise<string> {
  const page = await loadPage(gamePageUrl(`/World/Popmundo.aspx/City/RoadTrip/${request.to}`), { signal: ctx.signal });
  const button = qsa<HTMLInputElement>('input[name$="btnRoadTrip"]', page.doc).find((input) => input.name === request.vehicleButton);
  if (!button) throw new Error(`O veículo ${request.vehicleName} não está mais disponível para ${cityName(request.to)}`);
  await clickButton(page, button, {}, { signal: ctx.signal });
  const message = await gameMessage();
  return `Viagem para ${cityName(request.to)} com ${request.vehicleName} começou.${message ? ` ${message}` : ""}`;
}

async function step(state: TravelState, ctx: StepContext) {
  if (ctx.interrupted) {
    const text = "A página recarregou durante a compra. Confira os voos marcados no jogo antes de tentar de novo.";
    ctx.log(text, "error");
    ctx.message(text);
    return { state, done: true };
  }
  ctx.message("Comprando...");
  const { request } = state;
  const text =
    request.mode === "jet" ? await buyJet(request, ctx) : request.mode === "flight" ? await buyFlight(request, ctx) : await roadTrip(request, ctx);
  ctx.log(text, "success");
  ctx.message(text);
  notifySuccess(text);
  return { state, done: true };
}

export const travelTask = registerRun<TravelState>({
  id: TRAVEL_ID,
  title: "Viagem",
  describe: (state) => `viagem (${state.request.mode})`,
  step,
});
