/**
 * Envio de formulários ASP.NET WebForms por fetch, sem navegar a aba.
 *
 * As páginas do Popmundo são um único `<form>` WebForms: toda ação é um POST do formulário
 * inteiro, com os campos ocultos (`__VIEWSTATE`, `__EVENTVALIDATION`...) da página que foi
 * carregada. Para agir em segundo plano:
 *
 * 1. `loadPage(url)` busca a página (sem cache: o `__VIEWSTATE` tem que ser o atual);
 * 2. ache o botão, select ou alvo de postback no `page.doc`;
 * 3. `clickButton`, `postBack` ou `selectAndPostBack` envia o formulário e devolve a página
 *    de resposta, pronta para o próximo passo;
 * 4. confira o resultado: `fetchPageNotification()` traz a notificação que o jogo mostraria.
 *
 * Tudo passa pela fila do `timedFetch`. Escolha opções sempre com casamento exato
 * (`selectOption`): numa ação que gasta dinheiro, casar "10:00" com "0:00" é um bug caro.
 */

import { parseHtml, timedFetch } from "./fetch";

/** Uma página do jogo carregada por fetch, com a URL final (base para o `action` do form). */
export interface GamePage {
  doc: Document;
  url: string;
}

/** A resposta não era uma página logada do jogo (sessão caiu, ou redirecionou para o login). */
export class SessionLostError extends Error {
  constructor(url: string) {
    super(`A resposta não é uma página logada do jogo: ${url}`);
    this.name = "SessionLostError";
  }
}

/**
 * `true` se a resposta caiu numa página do jogo (`/World/Popmundo.aspx/...` e afins) de um
 * servidor numerado. Sem sessão, o jogo redireciona para a página de entrada, fora disso.
 *
 * Não usa o `div.idHolder`: ele mostra o id da entidade da página (banda, personagem) e falta
 * em páginas como `/ChooseCompany`. A confirmar no jogo: para onde a sessão expirada redireciona.
 */
export function isLoggedInUrl(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url);
    return /^\d+\./.test(hostname) && /\/Popmundo\.aspx(\/|$)/i.test(pathname);
  } catch {
    return false;
  }
}

async function toGamePage(
  promise: ReturnType<typeof timedFetch.request>,
  transformHtml?: (html: string) => string,
): Promise<GamePage> {
  const response = await promise;
  if (!response.ok) throw new Error(`Bad response status: ${response.status} (${response.url})`);
  if (!isLoggedInUrl(response.url)) throw new SessionLostError(response.url);
  const html = transformHtml ? transformHtml(response.text) : response.text;
  return { doc: parseHtml(html), url: response.url };
}

/** Opções comuns: `signal` cancela o envio (passe o `ctx.signal` do motor de execução). */
export interface RequestOptions {
  signal?: AbortSignal;
  /**
   * Transforma o HTML antes de virar `Document`. Ex.: `renderGameScripts`, para as estrelas e
   * barras (desenhadas por scripts inline, que não rodam num documento buscado) virarem HTML.
   */
  transformHtml?: (html: string) => string;
}

/**
 * URL de uma página do jogo no servidor atual, **sem** barra no fim, como os links do jogo.
 *
 * Use esta, não `getServerLink`, para páginas cujo formulário vai ser enviado: o `action` dos
 * formulários WebForms é relativo (`./555`) e é resolvido contra a URL da página. Com a barra
 * que `getServerLink` acrescenta, `.../Equipment/555/` + `./555` viraria `.../555/555`.
 */
export function gamePageUrl(path: string): string {
  return new URL(path.startsWith("/") ? path : `/${path}`, window.location.origin).toString();
}

/** Busca uma página do jogo, sem cache. Rejeita com `SessionLostError` se não estiver logado. */
export function loadPage(url: string | URL, { signal, transformHtml }: RequestOptions = {}): Promise<GamePage> {
  return toGamePage(timedFetch.request(url, { credentials: "include", signal }), transformHtml);
}

/** Formulário de um elemento, ou o primeiro da página (o `aspnetForm` do WebForms). */
export function findForm(doc: Document, element?: Element | null): HTMLFormElement | null {
  return (element?.closest("form") as HTMLFormElement | null) ?? doc.forms[0] ?? null;
}

const SKIPPED_TYPES = new Set(["submit", "button", "image", "reset", "file"]);
const FIELD_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA"]);

/**
 * Campos que o navegador enviaria num submit sem botão: inputs, selects e textareas com
 * nome, sem desabilitados, sem checkbox/radio desmarcados e sem botões. Inclui os campos
 * ocultos do WebForms. Campos repetidos (mesmo nome) são todos enviados. `<button>`,
 * `<fieldset>` e afins nunca entram: o botão clicado é somado por `clickButton`.
 */
export function serializeForm(form: HTMLFormElement): URLSearchParams {
  const body = new URLSearchParams();
  for (const element of Array.from(form.elements)) {
    // Compara pela tag, não por `instanceof`: no sandbox do gerenciador, a classe global
    // pode ser de outro realm que a do elemento.
    if (!FIELD_TAGS.has(element.tagName)) continue;
    const field = element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (!field.name || field.disabled) continue;

    if (field.tagName === "SELECT") {
      for (const option of Array.from((field as HTMLSelectElement).selectedOptions)) body.append(field.name, option.value);
      continue;
    }
    const type = (field.getAttribute("type") ?? "text").toLowerCase();
    if (SKIPPED_TYPES.has(type)) continue;
    if ((type === "checkbox" || type === "radio") && !(field as HTMLInputElement).checked) continue;
    body.append(field.name, field.value);
  }
  return body;
}

/** URL de envio do formulário, resolvida contra a URL da página (o `action` costuma ser relativo). */
export function formAction(form: HTMLFormElement, pageUrl: string): string {
  return new URL(form.getAttribute("action") || pageUrl, pageUrl).toString();
}

/** Envia o formulário com os campos atuais mais `extra` (que sobrescreve campos de mesmo nome). */
export function submitForm(
  page: GamePage,
  form: HTMLFormElement,
  extra: Record<string, string> = {},
  { signal }: RequestOptions = {},
): Promise<GamePage> {
  const body = serializeForm(form);
  for (const [name, value] of Object.entries(extra)) body.set(name, value);
  return toGamePage(
    timedFetch.request(formAction(form, page.url), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal,
    }),
  );
}

/**
 * Clica num botão de submit: envia o form com o par do botão. `<input type=submit>` e
 * `<button>` mandam `nome=valor`; `<input type=image>` (o ImageButton do WebForms) manda
 * `nome.x` e `nome.y`, como o navegador.
 */
export function clickButton(
  page: GamePage,
  button: HTMLInputElement | HTMLButtonElement,
  extra: Record<string, string> = {},
  options: RequestOptions = {},
): Promise<GamePage> {
  const form = findForm(page.doc, button);
  if (!form) throw new Error("Botão sem formulário");
  if (!button.name) throw new Error("Botão sem nome: o servidor não saberia qual ação executar");
  const isImage = button.tagName === "INPUT" && (button.getAttribute("type") ?? "").toLowerCase() === "image";
  const pair: Record<string, string> = isImage
    ? { [`${button.name}.x`]: "1", [`${button.name}.y`]: "1" }
    : { [button.name]: button.value };
  return submitForm(page, form, { ...pair, ...extra }, options);
}

/** Simula `__doPostBack(target, argument)`. */
export function postBack(
  page: GamePage,
  eventTarget: string,
  eventArgument = "",
  extra: Record<string, string> = {},
  options: RequestOptions = {},
): Promise<GamePage> {
  const form = findForm(page.doc);
  if (!form) throw new Error("Página sem formulário");
  return submitForm(page, form, { __EVENTTARGET: eventTarget, __EVENTARGUMENT: eventArgument, ...extra }, options);
}

/**
 * Lê o alvo de um `__doPostBack('alvo','argumento')` num atributo `onchange`/`href`/`onclick`,
 * inclusive na forma `setTimeout('__doPostBack(\'alvo\',\'\')', 0)` que o WebForms gera.
 */
export function parsePostBack(code: string | null | undefined): { target: string; argument: string } | null {
  if (!code) return null;
  const match = /__doPostBack\(\s*\\?['"]([^'"\\]+)\\?['"]\s*,\s*\\?['"]([^'"\\]*)\\?['"]\s*\)/.exec(code);
  return match ? { target: match[1], argument: match[2] } : null;
}

/**
 * Seleciona uma opção por valor ou texto **exato** (sem espaços nas pontas).
 * Devolve `false`, sem mudar nada, se nenhuma opção casa.
 */
export function selectOption(select: HTMLSelectElement, wanted: { value?: string; text?: string }): boolean {
  const option = Array.from(select.options).find((candidate) =>
    wanted.value !== undefined
      ? candidate.value === wanted.value
      : (candidate.textContent ?? "").trim() === wanted.text?.trim(),
  );
  if (!option) return false;
  for (const candidate of Array.from(select.options)) candidate.selected = candidate === option;
  return true;
}

/**
 * Escolhe uma opção num select com AutoPostBack e envia o postback dele.
 * O alvo vem do `onchange`; sem ele, usa o `name` do select (convenção do WebForms).
 */
export function selectAndPostBack(
  page: GamePage,
  select: HTMLSelectElement,
  wanted: { value?: string; text?: string },
  options: RequestOptions = {},
): Promise<GamePage> {
  if (!selectOption(select, wanted)) {
    throw new Error(`Opção não encontrada em ${select.name || select.id}: ${wanted.value ?? wanted.text}`);
  }
  const target = parsePostBack(select.getAttribute("onchange"))?.target ?? select.name;
  return postBack(page, target, "", {}, options);
}
