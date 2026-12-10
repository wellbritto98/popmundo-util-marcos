/**
 * Shows capturados, no storage do gerenciador (`KEYS.shows()`), únicos pelo caminho da URL.
 * Mesmo formato da v1, para a importação e o CSV continuarem iguais.
 */

import { readValue, writeValue } from "@/lib/storage";
import { type CapturedShow, KEYS } from "../keys";
import { showKey } from "../legacy-import";

export function readShows(): CapturedShow[] {
  return readValue<CapturedShow[]>(KEYS.shows(), []);
}

/** Grava ou atualiza um show. Devolve `true` se era novo. */
export function upsertShow(show: CapturedShow): boolean {
  const shows = readShows();
  const key = showKey(show.url);
  const index = shows.findIndex((item) => showKey(item.url) === key);
  if (index >= 0) shows[index] = show;
  else shows.push(show);
  writeValue(KEYS.shows(), shows);
  return index < 0;
}

export function clearShows(): void {
  writeValue<CapturedShow[]>(KEYS.shows(), []);
}

const CSV_COLUMNS: [keyof CapturedShow, string][] = [
  ["local", "Local"],
  ["cidade", "Cidade"],
  ["horario", "Horário"],
  ["publico", "Público"],
  ["lucros_artista", "Lucros do artista"],
  ["equipamento_palco", "Equipamento de palco"],
  ["exposicao_midia", "Exposição à mídia"],
  ["preco_ingresso", "Preço do ingresso"],
  ["musicas_tocadas", "Músicas tocadas"],
  ["nota_show", "Nota do show"],
  ["resenha_setlist", "Resenha do setlist"],
  ["avaliacao_integrantes", "Avaliação dos integrantes"],
  ["url", "URL"],
];

function csvCell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

/** CSV com as mesmas colunas da v1, com BOM (o Excel lê os acentos certo). */
export function showsToCsv(shows: CapturedShow[]): string {
  const lines = [CSV_COLUMNS.map(([, title]) => csvCell(title)).join(",")];
  for (const show of shows) lines.push(CSV_COLUMNS.map(([key]) => csvCell(show[key])).join(","));
  return "﻿" + lines.join("\r\n");
}

/**
 * Baixa um arquivo pelo navegador. O link temporário vai para `container` (dentro do shadow
 * root, para não tocar o DOM da página).
 */
export function downloadFile(name: string, content: string, type: string, container: HTMLElement): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  container.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
