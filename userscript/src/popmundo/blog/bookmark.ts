/**
 * Seguir (marcar) e deixar de seguir (desmarcar) o blog de um personagem.
 *
 * - **Remover:** POST do botão de excluir da linha do blog na página de favoritos
 *   (`/Character/Bookmarks`, botão `btnDelete`, segundo a v1), por fetch.
 * - **Seguir:** o ícone de marcador do blog chama `toggleBookmark(this, 5, <id>)`, uma função
 *   da página cuja requisição não conhecemos. Então a página do blog é aberta num iframe oculto
 *   e o ícone é clicado lá. Se um dia a requisição for conhecida (DevTools → Network ao clicar
 *   no ícone), troque por um POST direto.
 *
 * Nos dois casos, só age quando o estado atual é lido com certeza (a v1 clicava às cegas quando
 * não lia o estado, e podia desmarcar o que já estava marcado), e confere relendo os favoritos.
 */

import { withHiddenFrame, waitFor } from "@/lib/hidden-frame";
import { clickButton, gamePageUrl, loadPage, qsa } from "@/popmundo/utils";
import { BOOKMARKS_PATH, blogPath, refreshBookmarks } from "./relations";

/** Ícone de marcador do blog `characterId`: o `toggleBookmark(this, 5, <id>)` exato, ou `bkmBlog`. */
export function findBookmarkIcon(doc: Document, characterId: number): HTMLImageElement | null {
  const pattern = new RegExp(`toggleBookmark\\s*\\(\\s*this\\s*,\\s*5\\s*,\\s*${characterId}\\s*\\)`, "i");
  return (
    qsa<HTMLImageElement>('img[onclick*="toggleBookmark"]', doc).find((img) =>
      pattern.test(img.getAttribute("onclick") ?? ""),
    ) ?? doc.querySelector<HTMLImageElement>('img[id*="bkmBlog"]')
  );
}

/**
 * Estado do ícone pelo nome da imagem (não depende do idioma). Página real (dez/2026):
 * `BkmYOff.png` = marcado (título "Remover favorito"), `BkmNOff.png` = não marcado ("Adicionar
 * favorito"). O `Y`/`N` é o estado; `On`/`Off` é só o hover (`toggleBookmarkImage`).
 * `null` = não deu para saber. (A v1 lia `BkmNOn` como marcado, o que não bate com o jogo.)
 */
export function bookmarkIconState(icon: HTMLImageElement | null): boolean | null {
  const src = icon?.getAttribute("src") ?? "";
  if (/bkmy(on|off)/i.test(src)) return true;
  if (/bkmn(on|off)/i.test(src)) return false;
  return null;
}

export type BookmarkOutcome = "done" | "already";

/** Marca o blog de `characterId`. */
export async function followBlog(characterId: number, signal?: AbortSignal): Promise<BookmarkOutcome> {
  const outcome = await withHiddenFrame(
    gamePageUrl(blogPath(characterId)),
    async (doc) => {
      const icon = findBookmarkIcon(doc, characterId);
      const state = bookmarkIconState(icon);
      if (!icon || state === null) throw new Error("Ícone de marcador do blog não encontrado ou ilegível");
      if (state) return "already" as const;
      icon.click();
      // O jogo troca a imagem quando a marcação termina.
      await waitFor(() => bookmarkIconState(findBookmarkIcon(doc, characterId)) === true, 8000, signal);
      return "done" as const;
    },
    { signal },
  );
  const bookmarks = await refreshBookmarks(signal);
  if (!bookmarks.some((person) => person.id === characterId)) {
    throw new Error("O jogo não confirmou: o blog não aparece nos favoritos");
  }
  return outcome;
}

/** Desmarca o blog de `characterId`, pelo botão de excluir da página de favoritos. */
export async function unfollowBlog(characterId: number, signal?: AbortSignal): Promise<BookmarkOutcome> {
  const page = await loadPage(gamePageUrl(BOOKMARKS_PATH), { signal });
  const link = qsa<HTMLAnchorElement>('a[href*="/Character/Blog/"]', page.doc).find((anchor) =>
    new RegExp(`/Character/Blog/${characterId}(?:\\D|$)`).test(anchor.getAttribute("href") ?? ""),
  );
  let outcome: BookmarkOutcome = "already";
  if (link) {
    const row = link.closest("tr") ?? link.parentElement;
    const button = row?.querySelector<HTMLInputElement>(
      'input[type="image"][id*="btnDelete"], input[type="image"][name*="btnDelete"], input[type="submit"][id*="btnDelete"], input[type="submit"][name*="btnDelete"]',
    );
    if (!button) throw new Error("Botão de remover o favorito não encontrado");
    await clickButton(page, button, {}, { signal });
    outcome = "done";
  }
  const bookmarks = await refreshBookmarks(signal);
  if (bookmarks.some((person) => person.id === characterId)) {
    throw new Error("O jogo não confirmou: o blog continua nos favoritos");
  }
  return outcome;
}
