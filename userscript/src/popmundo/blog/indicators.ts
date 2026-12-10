/**
 * Indicadores nos comentários de uma página de blog (`/Character/Blog/<id>`): antes do nome de
 * cada autor, dois botões pequenos, injetados no DOM da página (fora do shadow root):
 *
 * - 👀 o autor segue o seu blog (apagado quando não segue);
 * - ✅ você segue o blog dele / ➕ não segue.
 *
 * Sem as listas carregadas, os dois mostram "?": os indicadores não fazem requisição; clicar
 * abre o popup (`popup.ts`), que tem o botão para carregar. Nos comentários do dono do blog
 * aparece ⭐.
 *
 * A detecção dos comentários vem da v1: o autor é o último link de personagem dentro da caixa
 * do comentário, a caixa sendo o ancestral mais próximo (até 9 níveis) cujo texto tem "#N." e até
 * 2500 caracteres. Conferido no jogo pelo texto: os comentários aparecem como "#1. texto … autor".
 */

import { injectPageStyle } from "@/lib/page-style";
import { scopedId } from "@/script";
import { openBlogPopup } from "./popup";
import { type BlogRelations, followsMe, getRelations, iFollow, subscribeRelations } from "./relations";

const ROOT_CLASS = scopedId("blog-ind");
const OFF_CLASS = scopedId("blog-ind-off");

const CSS = `
.${ROOT_CLASS} { display: inline-flex; gap: 2px; margin-right: 4px; vertical-align: middle; }
.${ROOT_CLASS} button {
  all: unset; cursor: pointer; font-size: 12px; line-height: 1; padding: 1px 3px;
  border-radius: 4px; border: 1px solid rgba(127,127,127,.35); background: rgba(127,127,127,.12);
}
.${ROOT_CLASS} button:hover { background: rgba(127,127,127,.28); }
.${ROOT_CLASS} .${OFF_CLASS} { opacity: .35; filter: grayscale(1); }
`;

/** Id do dono do blog, se a página atual for um blog. */
export function blogOwnerId(pathname = location.pathname): number | null {
  const match = /\/Popmundo\.aspx\/Character\/Blog\/(\d+)/i.exec(pathname);
  return match ? Number(match[1]) : null;
}

function characterIdOf(link: Element): number | null {
  const match = /\/Popmundo\.aspx\/Character\/(\d+)\/?$/i.exec(link.getAttribute("href") ?? "");
  return match ? Number(match[1]) : null;
}

function commentBox(link: Element): Element | null {
  let node: Element | null = link;
  for (let level = 0; level < 9 && node && node !== document.body; level++, node = node.parentElement) {
    const text = (node.textContent ?? "").trim();
    if (text.length <= 2500 && /#\s*\d+\s*[.:]/.test(text)) return node;
  }
  return null;
}

/** Link do autor de cada comentário da página. */
export function findCommentAuthors(root: ParentNode = document): HTMLAnchorElement[] {
  const main = root.querySelector("#ppm-content") ?? root.querySelector("#ctl00_cphLeftColumn") ?? root;
  const groups = new Map<Element, HTMLAnchorElement[]>();
  for (const link of Array.from(main.querySelectorAll<HTMLAnchorElement>('a[href*="/Popmundo.aspx/Character/"]'))) {
    if (characterIdOf(link) === null || link.closest(`.${ROOT_CLASS}, nav, header, #ctl00_cphRightColumn`)) continue;
    const box = commentBox(link);
    if (!box) continue;
    const group = groups.get(box) ?? [];
    group.push(link);
    groups.set(box, group);
  }
  return [...groups.values()].map((group) => group[group.length - 1]);
}

interface Indicator {
  id: number;
  name: string;
  follows: HTMLButtonElement;
  followed: HTMLButtonElement;
}

function paint(indicator: Indicator, relations: BlogRelations | null): void {
  const follows = followsMe(relations, indicator.id);
  const followed = iFollow(relations, indicator.id);
  indicator.follows.textContent = follows === null ? "?" : "👀";
  indicator.follows.classList.toggle(OFF_CLASS, follows === false);
  indicator.follows.title =
    follows === null ? "Listas não carregadas" : follows ? `${indicator.name} segue o seu blog` : `${indicator.name} não segue o seu blog`;
  indicator.followed.textContent = followed === null ? "?" : followed ? "✅" : "➕";
  indicator.followed.title =
    followed === null ? "Listas não carregadas" : followed ? `Você segue o blog de ${indicator.name}` : `Você não segue o blog de ${indicator.name}`;
}

/** Põe os indicadores nos comentários e os mantém atualizados. Sem requisições. */
export function startBlogIndicators(): void {
  const owner = blogOwnerId();
  if (owner === null) return;
  injectPageStyle("blog-indicadores", CSS);

  const indicators: Indicator[] = [];
  for (const link of findCommentAuthors()) {
    if (link.previousElementSibling?.classList.contains(ROOT_CLASS)) continue;
    const id = characterIdOf(link);
    if (id === null) continue;
    const name = (link.textContent ?? "").trim() || `Personagem ${id}`;

    const wrapper = document.createElement("span");
    wrapper.className = ROOT_CLASS;
    if (id === owner) {
      const star = document.createElement("button");
      star.type = "button";
      star.textContent = "⭐";
      star.title = "Dono do blog";
      star.addEventListener("click", (event) => {
        event.preventDefault();
        openBlogPopup({ id, name, anchor: star });
      });
      wrapper.append(star);
      link.before(wrapper);
      continue;
    }

    const make = () => {
      const button = document.createElement("button");
      button.type = "button";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        openBlogPopup({ id, name, anchor: button });
      });
      return button;
    };
    const indicator: Indicator = { id, name, follows: make(), followed: make() };
    wrapper.append(indicator.follows, indicator.followed);
    link.before(wrapper);
    indicators.push(indicator);
  }

  const repaint = () => {
    const relations = getRelations();
    for (const indicator of indicators) paint(indicator, relations);
  };
  repaint();
  subscribeRelations(repaint);
}
