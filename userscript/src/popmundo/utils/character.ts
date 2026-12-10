/**
 * Leitura de dados do personagem a partir do DOM.
 *
 * Todas as funções aceitam `root`: por padrão a página atual, mas também um Document
 * vindo de `fetchDocument`.
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/utils.js, de ilpersi, sob GPL-3.0.
 */

import { qs, type QueryRoot } from "./dom";
import type { GameCode } from "./game";

const CHAR_PRESENTATION_BOX = "#ppm-content > div.box.ofauto.charPresBox";

/**
 * ID do seu personagem, lido do `div.idHolder` que o jogo põe em todas as páginas.
 *
 * @returns O ID, ou `0` se não encontrado (ex.: deslogado).
 */
export function getMyID(root: QueryRoot = document): number {
  const text = qs("div.idHolder", root)?.textContent ?? "";
  const id = parseInt(text, 10);
  return Number.isFinite(id) ? id : 0;
}

/**
 * Nome do personagem no cabeçalho da página de personagem.
 *
 * Só existe em algumas páginas (perfil do personagem e afins); fora delas devolve `""`.
 * Numa página de outro personagem, devolve o nome dele.
 */
export function getMyName(root: QueryRoot = document): string {
  return (qs(`${CHAR_PRESENTATION_BOX} > h2`, root)?.textContent ?? "").trim();
}

/**
 * URL da foto do personagem, lida do `background: url(...)` do avatar na página de personagem.
 *
 * @returns A URL, ou `""` se não encontrada.
 */
export function getCharacterPictureURL(root: QueryRoot = document): string {
  const avatar = qs(`${CHAR_PRESENTATION_BOX} > div.avatar.pointer.idTrigger`, root);
  const style = avatar?.getAttribute("style") ?? "";
  const match = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(style);
  return match ? match[1] : "";
}

/**
 * Jogo do personagem de uma página de personagem, seja quem for o logado.
 *
 * Primeiro olha o menu (independe de idioma): personagem do Popmundo tem link de Songs,
 * do The Great Heist tem RapSheet. Se não decidir, usa a linha "Game" das informações
 * principais, cujo valor ("Popmundo" / "The Great Heist") não é traduzido.
 *
 * Para o jogo da sua própria conta, use `getGameCode()`.
 *
 * @returns `"ppm"`, `"tgh"`, ou `null` se não der para saber.
 */
export function parseCharacterGame(root: QueryRoot = document): GameCode | null {
  const hasSongs = qs('a[href*="/Character/Songs/"]', root) !== null;
  const hasRapSheet = qs('a[href*="/Character/RapSheet/"]', root) !== null;
  if (hasSongs !== hasRapSheet) return hasRapSheet ? "tgh" : "ppm";

  // A primeira linha das informações principais é "<strong>Game:</strong> <valor>".
  const gameCell = qs(".charMainInfo tr td", root);
  if (!gameCell) return null;
  const label = qs("strong", gameCell)?.textContent ?? "";
  const value = (gameCell.textContent ?? "").replace(label, "").trim();
  if (!value) return null;
  return /popmundo/i.test(value) ? "ppm" : "tgh";
}
