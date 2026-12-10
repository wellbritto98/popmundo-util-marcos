/**
 * Atalhos tipados para querySelector.
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/css-helper.js (classe CssSelectorHelper), de ilpersi, sob GPL-3.0.
 */

/** Onde a busca começa: o `document`, um elemento ou um Document vindo de `fetchDocument`. */
export type QueryRoot = ParentNode;

/** Primeiro elemento que casa com o seletor, ou `null`. */
export function qs<T extends Element = HTMLElement>(selector: string, root: QueryRoot = document): T | null {
  return root.querySelector<T>(selector);
}

/** Todos os elementos que casam com o seletor, como array de verdade. */
export function qsa<T extends Element = HTMLElement>(selector: string, root: QueryRoot = document): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

/** `true` se algum elemento casa com o seletor. */
export function exists(selector: string, root: QueryRoot = document): boolean {
  return root.querySelector(selector) !== null;
}

/** Texto (com trim) do primeiro elemento que casa, ou `null`. */
export function qsText(selector: string, root: QueryRoot = document): string | null {
  const node = root.querySelector(selector);
  return node ? (node.textContent ?? "").trim() : null;
}

/** Atributo do primeiro elemento que casa, ou `null` se não houver elemento ou atributo. */
export function qsAttr(selector: string, name: string, root: QueryRoot = document): string | null {
  return root.querySelector(selector)?.getAttribute(name) ?? null;
}

/** Ancestral mais próximo (ou o próprio nó) que casa com o seletor. */
export function closest<T extends Element = HTMLElement>(selector: string, start: Element | null): T | null {
  return start ? start.closest<T>(selector) : null;
}

/** Descreve um nó em uma linha, ex.: `<div#id.classe> "texto…"`. Útil em logs. */
export function describeNode(node: Node | null): string {
  if (!node) return "null";
  const text = truncate((node.textContent ?? "").trim(), 60);

  if (node.nodeType === Node.TEXT_NODE) return `#text "${text}"`;
  if (node instanceof Element) {
    let label = node.tagName.toLowerCase();
    if (node.id) label += `#${node.id}`;
    if (node.classList.length) label += `.${Array.from(node.classList).join(".")}`;
    return `<${label}> "${text}"`;
  }
  return node.nodeName;
}

/**
 * Formata o resultado de uma busca em várias linhas (seletor, quantidade e cada nó).
 *
 * @example
 * log(prettyPrint("div.idHolder", qs("div.idHolder")));
 */
export function prettyPrint(selector: string, result: Element | Element[] | NodeListOf<Element> | null): string {
  const lines = [`Selector: ${selector}`];
  if (!result) {
    lines.push("Result  : null");
  } else if (result instanceof Element) {
    lines.push(`Node    : ${describeNode(result)}`);
  } else {
    lines.push(`Count   : ${result.length}`);
    Array.from(result).forEach((node, i) => lines.push(`[${i}]     ${describeNode(node)}`));
  }
  return lines.join("\n");
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
