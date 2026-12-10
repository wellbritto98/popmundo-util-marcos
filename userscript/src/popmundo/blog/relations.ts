/**
 * Quem segue o blog do personagem (`/Character/BlogFollowers`) e quais blogs ele marcou
 * (`/Character/Bookmarks`). O id de um blog é o id do personagem dono (`/Character/Blog/<id>`,
 * conferido no jogo), então as duas listas se cruzam pelo id.
 *
 * As listas só são buscadas num clique (2 requisições) e ficam guardadas na aba por
 * `CACHE_TTL`, para os indicadores dos comentários e o painel usarem sem buscar de novo.
 * Não se sabe se as listas têm paginação: só a primeira página é lida (a confirmar no jogo).
 */

import { useSyncExternalStore } from "react";
import { gamePageUrl, loadPage, qsa } from "@/popmundo/utils";
import { scopedId } from "@/script";

export interface BlogPerson {
  id: number;
  name: string;
}

export interface BlogRelations {
  followers: BlogPerson[];
  bookmarks: BlogPerson[];
  loadedAt: number;
}

export const FOLLOWERS_PATH = "/World/Popmundo.aspx/Character/BlogFollowers";
export const BOOKMARKS_PATH = "/World/Popmundo.aspx/Character/Bookmarks";
export const blogPath = (characterId: number) => `/World/Popmundo.aspx/Character/Blog/${characterId}`;

const CACHE_KEY = scopedId("blog:relacoes");
const CACHE_TTL = 15 * 60_000;

function collect(doc: Document, preferred: string, generic: string, pattern: RegExp): BlogPerson[] {
  let links = qsa<HTMLAnchorElement>(preferred, doc);
  if (!links.length) links = qsa<HTMLAnchorElement>(generic, qs(doc));
  const people = new Map<number, BlogPerson>();
  for (const link of links) {
    const match = pattern.exec(link.getAttribute("href") ?? "");
    if (!match) continue;
    const id = Number(match[1]);
    if (!people.has(id)) people.set(id, { id, name: (link.textContent ?? "").trim() || `Personagem ${id}` });
  }
  return [...people.values()];
}

function qs(doc: Document): ParentNode {
  return doc.querySelector("#ppm-content") ?? doc.querySelector("#ctl00_cphLeftColumn") ?? doc;
}

/** Seguidores: links `/Character/<id>` (o repeater `repMain`, segundo a v1). */
export function parseFollowers(doc: Document): BlogPerson[] {
  return collect(
    doc,
    'a[id*="repMain"][href*="/Popmundo.aspx/Character/"]',
    'a[href*="/Popmundo.aspx/Character/"]',
    /\/Popmundo\.aspx\/Character\/(\d+)\/?$/i,
  );
}

/** Blogs marcados: links `/Character/Blog/<id>` (o repeater `repBlogs`, segundo a v1). */
export function parseBookmarks(doc: Document): BlogPerson[] {
  return collect(
    doc,
    'a[id*="repBlogs"][href*="/Character/Blog/"]',
    'a[href*="/Character/Blog/"]',
    /\/Character\/Blog\/(\d+)/i,
  );
}

/* ------------------------------------------------------------------ cache da aba */

const listeners = new Set<() => void>();
let current: BlogRelations | null = readCache();

function readCache(): BlogRelations | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as BlogRelations) : null;
    return parsed && Date.now() - parsed.loadedAt < CACHE_TTL ? parsed : null;
  } catch {
    return null;
  }
}

function setRelations(next: BlogRelations | null): void {
  current = next;
  try {
    if (next) sessionStorage.setItem(CACHE_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // Sem sessionStorage, só não sobrevive ao recarregamento.
  }
  for (const listener of listeners) listener();
}

export function getRelations(): BlogRelations | null {
  if (current && Date.now() - current.loadedAt >= CACHE_TTL) current = null;
  return current;
}

/** Avisa quando as listas mudam. Devolve a função que cancela. */
export function subscribeRelations(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBlogRelations(): BlogRelations | null {
  return useSyncExternalStore(subscribeRelations, getRelations);
}

/** Busca as duas listas (2 requisições). Só depois de um clique. */
export async function fetchRelations(signal?: AbortSignal): Promise<BlogRelations> {
  const followersPage = await loadPage(gamePageUrl(FOLLOWERS_PATH), { signal });
  const bookmarksPage = await loadPage(gamePageUrl(BOOKMARKS_PATH), { signal });
  const relations = {
    followers: parseFollowers(followersPage.doc),
    bookmarks: parseBookmarks(bookmarksPage.doc),
    loadedAt: Date.now(),
  };
  setRelations(relations);
  return relations;
}

/** Relê só os blogs marcados (1 requisição), depois de seguir ou remover. */
export async function refreshBookmarks(signal?: AbortSignal): Promise<BlogPerson[]> {
  const page = await loadPage(gamePageUrl(BOOKMARKS_PATH), { signal });
  const bookmarks = parseBookmarks(page.doc);
  const base = getRelations();
  if (base) setRelations({ ...base, bookmarks });
  return bookmarks;
}

/* ------------------------------------------------------------------ consultas */

export function followsMe(relations: BlogRelations | null, id: number): boolean | null {
  return relations ? relations.followers.some((person) => person.id === id) : null;
}

export function iFollow(relations: BlogRelations | null, id: number): boolean | null {
  return relations ? relations.bookmarks.some((person) => person.id === id) : null;
}

/** Blogs que eu marquei e cujos donos não me seguem. */
export function notFollowingBack(relations: BlogRelations): BlogPerson[] {
  const followers = new Set(relations.followers.map((person) => person.id));
  return relations.bookmarks.filter((person) => !followers.has(person.id));
}

export function mutualCount(relations: BlogRelations): number {
  const bookmarks = new Set(relations.bookmarks.map((person) => person.id));
  return relations.followers.filter((person) => bookmarks.has(person.id)).length;
}

/** Comparação sem acentos e sem caixa, para a busca por nome. */
export function normalizeName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/ø/g, "o")
    .toLowerCase()
    .trim();
}
