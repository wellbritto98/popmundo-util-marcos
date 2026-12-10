/**
 * Banda do personagem atual. `/World/Popmundo.aspx/Artist`, sem id, abre a banda do personagem;
 * o id dela aparece nos links da própria página (`/Artist/RankingCompetition/<id>` e afins).
 */

import { gamePageUrl, loadPage, qsa } from "@/popmundo/utils";

/** Id da banda nos links de uma página da banda. */
export function parseArtistId(doc: Document): number | null {
  for (const link of qsa<HTMLAnchorElement>('a[href*="/Artist/"]', doc)) {
    const match = /\/Popmundo\.aspx\/Artist\/(?:RankingCompetition|Boost|Message|Vehicle|Crew|Equipment)\/(\d+)/i.exec(
      link.getAttribute("href") ?? "",
    );
    if (match) return Number(match[1]);
  }
  return null;
}

/** Busca o id da banda do personagem atual (uma requisição). `null` se ele não tem banda. */
export async function findMyArtistId(signal?: AbortSignal): Promise<number | null> {
  const page = await loadPage(gamePageUrl("/World/Popmundo.aspx/Artist"), { signal });
  return parseArtistId(page.doc);
}
