/**
 * Leitura das páginas de shows da banda: a lista (`/Artist/PastPerformances/<id>` e
 * `/Artist/UpcomingPerformances/<id>`) e os detalhes de um show (`/Artist/PerformanceDetails/<id>`).
 *
 * Conferido no jogo (dez/2026, pelo texto das páginas): a lista é uma tabela com data (precedida
 * de uma chave de ordenação oculta), cidade (nos próximos: "Clube em Tromsø") e o link
 * "Detalhes"; os detalhes têm Local, Cidade, Horário, Público, Lucros do artista, Equipamento de
 * palco, Exposição à mídia, Preço do ingresso, a crítica curta (músicas tocadas, nota com link
 * para `/Help/Scoring/<n>`), integrantes e setlist com avaliação, e os links « (show anterior,
 * mais antigo) e » (seguinte). Show que falhou ou ainda não aconteceu não tem os campos de
 * resultado; eles ficam vazios.
 *
 * Os ids dos controles (`ctl00_cphLeftColumn_ctl01_*`) vêm da v1. Os rótulos em português são
 * só o plano B; ids e links não dependem do idioma.
 */

import { qs, qsa } from "@/popmundo/utils";
import type { CapturedShow } from "../keys";

const ID = "#ctl00_cphLeftColumn_ctl01_";

/** Texto de um elemento sem as chaves de ordenação ocultas (`.sortkey`), com espaços normalizados. */
export function cleanText(element: Element | null | undefined): string {
  if (!element) return "";
  const clone = element.cloneNode(true) as Element;
  for (const hidden of Array.from(clone.querySelectorAll(".sortkey"))) hidden.remove();
  return (clone.textContent ?? "").replace(/\s+/g, " ").trim();
}

/**
 * Valor de uma célula. Estrelas e barras não têm texto (são imagens com `title`, depois do
 * `renderGameScripts`): aí vale o número do `title` ("3,5 de 5 estrelas" → "3,5").
 */
export function cellValue(cell: Element | null | undefined): string {
  if (!cell) return "";
  const text = cleanText(cell);
  if (text) return text;
  const title = cell.querySelector("[title]")?.getAttribute("title") ?? "";
  return /-?\d+(?:[.,]\d+)?/.exec(title)?.[0] ?? title.trim();
}

/** Linhas `rótulo: valor` de todas as tabelas da página (a v1 lia só a primeira). */
function labelledRows(doc: Document): Map<string, Element> {
  const rows = new Map<string, Element>();
  for (const tr of qsa("tr", doc)) {
    const cells = tr.querySelectorAll("td, th");
    if (cells.length < 2) continue;
    const label = cleanText(cells[0]).replace(/:$/, "").toLowerCase();
    if (label && !rows.has(label)) rows.set(label, cells[cells.length - 1]);
  }
  return rows;
}

function byLabel(rows: Map<string, Element>, labels: string[]): string {
  for (const label of labels) {
    const cell = rows.get(label);
    if (cell) return cellValue(cell);
  }
  return "";
}

/** Valor pelo id do controle; sem ele, pelo rótulo. */
function field(doc: Document, rows: Map<string, Element>, selector: string, labels: string[]): string {
  const element = qs(selector, doc);
  // Linhas e blocos com tabela (`trAudience`, `divSetlistRating`): o valor é a última célula.
  if (element) return cellValue(element.querySelector("td:last-child") ?? element);
  return byLabel(rows, labels);
}

/** Integrantes: linhas com link de personagem, função e avaliação. "Nome (função): nota | ...". */
function members(doc: Document): string {
  const parts: string[] = [];
  for (const tr of qsa("tr", doc)) {
    const link = tr.querySelector('a[href*="/World/Popmundo.aspx/Character/"]');
    if (!link || /\/Character\/Song\//.test(link.getAttribute("href") ?? "")) continue;
    const cells = Array.from(tr.querySelectorAll("td"));
    if (cells.length < 2) continue;
    const name = cleanText(link);
    // Página real (dez/2026): nome | função ("Baterista / Dançarino(a)") | avaliação em estrelas.
    // Sem a coluna da função, ela pode estar na célula do nome, depois dele.
    const role =
      cells.length >= 3 ? cleanText(cells[1]) : cleanText(link.closest("td")).replace(name, "").trim();
    const rating = cellValue(cells[cells.length - 1]);
    parts.push(`${name}${role ? ` (${role})` : ""}: ${rating}`);
  }
  return parts.join(" | ");
}

export interface ShowDetails {
  show: CapturedShow;
  /** Show anterior (mais antigo), link «. */
  previousUrl: string | null;
  /** Show seguinte (mais novo), link ». */
  nextUrl: string | null;
}

function navLink(doc: Document, idSuffix: string, arrow: string, pageUrl: string): string | null {
  const byId = qs<HTMLAnchorElement>(`${ID}${idSuffix}`, doc);
  const byText = qsa<HTMLAnchorElement>('a[href*="/Artist/PerformanceDetails/"]', doc).find(
    (link) => cleanText(link) === arrow,
  );
  const href = (byId ?? byText)?.getAttribute("href");
  return href ? new URL(href, pageUrl).toString() : null;
}

/** Lê a página de detalhes de um show. Passe o HTML por `renderGameScripts` antes. */
export function parseShowDetails(doc: Document, url: string): ShowDetails {
  const rows = labelledRows(doc);
  const critique = cleanText(qs("#ppm-content", doc) ?? doc.body);

  const show: CapturedShow = {
    local: field(doc, rows, `${ID}lnkVenue`, ["local", "venue"]),
    cidade: field(doc, rows, `${ID}lnkVenueCity`, ["cidade", "city"]),
    horario: byLabel(rows, ["horário", "time"]),
    publico: field(doc, rows, `${ID}trAudience`, ["público", "audience"]),
    lucros_artista: field(doc, rows, `${ID}trArtistProfit`, ["lucros do artista", "artist profit"]),
    equipamento_palco: field(doc, rows, `${ID}trStageEquipment`, ["equipamento de palco", "stage equipment"]),
    exposicao_midia: field(doc, rows, `${ID}trMediaExposure`, ["exposição à mídia", "media exposure"]),
    preco_ingresso: byLabel(rows, ["preço do ingresso", "ticket price"]),
    musicas_tocadas: /(\d+)\s+(?:músicas?\s+foram\s+tocadas|songs?\s+were\s+played)/i.exec(critique)?.[1] ?? "",
    // A nota da crítica é um link para a explicação da escala: não depende do idioma.
    nota_show: cleanText(qs('#ppm-content a[href*="/Help/Scoring/"]', doc) ?? qs('a[href*="/Help/Scoring/"]', doc)),
    resenha_setlist: field(doc, rows, `${ID}divSetlistRating`, ["resenha do setlist", "setlist review"]),
    avaliacao_integrantes: members(doc),
    url,
  };

  return {
    show,
    previousUrl: navLink(doc, "lnkPreviousShow", "«", url),
    nextUrl: navLink(doc, "lnkNextShow", "»", url),
  };
}

export interface ShowListItem {
  url: string;
  /** "26/04/2026, 22:00" */
  date: string;
  city: string;
}

/** Shows de uma página de lista (passados ou próximos), na ordem da página. */
export function parseShowList(doc: Document, pageUrl: string): ShowListItem[] {
  const items: ShowListItem[] = [];
  const seen = new Set<string>();
  for (const tr of qsa("tr", doc)) {
    const link = tr.querySelector<HTMLAnchorElement>('a[href*="/Artist/PerformanceDetails/"]');
    if (!link) continue;
    const url = new URL(link.getAttribute("href") ?? "", pageUrl).toString();
    if (seen.has(url)) continue;
    seen.add(url);
    const cells = tr.querySelectorAll("td");
    items.push({ url, date: cleanText(cells[0]), city: cleanText(cells[1]) });
  }
  return items;
}
