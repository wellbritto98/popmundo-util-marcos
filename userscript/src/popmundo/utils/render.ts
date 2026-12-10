/**
 * Troca os scripts inline de estrelas e barras do jogo pelo HTML que eles desenhariam.
 *
 * As páginas do Popmundo desenham estrelas e barras com scripts inline, por exemplo
 * `<script type="text/javascript">drawProgressBar(0, false, "0%", "progressBar", false, "0%");</script>`.
 * Ao buscar uma página com `fetchText` e inserir o HTML com `innerHTML`, esses scripts não rodam
 * e o trecho fica vazio. `renderGameScripts(html)` resolve isso antes de inserir.
 *
 * O HTML gerado usa as classes CSS do jogo (`progressBar`, `full`, `high`, `med`, `low`, `neg`,
 * `pos`, imagens `TinyStar_*.png`). O CSS do jogo não entra no shadow root do app: dentro do
 * app essas barras aparecem sem estilo. Insira o resultado no DOM da página para ver o visual do jogo.
 *
 * A lógica segue as funções originais do jogo (drawStarCount, drawProgressBar, drawPlusMinusBar).
 *
 * Adaptado de Popmundo-Utils (https://github.com/ilpersi/Popmundo-Utils),
 * common/utils.js, de ilpersi, sob GPL-3.0.
 */

/* ------------------------------------------------------------------ regex */
// Factories, e não constantes: regex com /g guarda `lastIndex`, e uma instância
// compartilhada vazaria esse estado de uma chamada para outra.

/** Casa `<script>drawStarCount(gold, white, grey, "texto", "classe", "caminho", txtOnly);</script>`. */
export function starsScriptRegex(): RegExp {
  return /<script type="text\/javascript">drawStarCount\((?<goldStars>[0-5]),\s*(?<whiteStars>[0-5]),\s*(?<greyStars>[0-5]),\s*"(?<starTxt>[^"]+?)",\s*"(?<starClass>[^"]*?)",\s*"(?<imgPath>[^"]*?)",\s*(?<txtOnly>false|true)\s*\);*<\/script>/gm;
}

/** Casa `<script>drawProgressBar(valor, invertido, "texto", "classe", interno, "texto2");</script>`. */
export function progressBarScriptRegex(): RegExp {
  return /<script type="text\/javascript">drawProgressBar\((?<value>[0-9]{1,3}),\s*(?<inverted>false|true),\s*"(?<title>[^"]+?)",\s*"(?<className>[^"]+?)",\s*(?<withInner>false|true),\s*"(?<innerText>[^"]+?)"\s*\);<\/script>/gm;
}

/** Casa `<script>drawPlusMinusBar(valor, "texto", "classe", interno, "texto2");</script>`. */
export function plusMinusBarScriptRegex(): RegExp {
  return /<script type="text\/javascript">drawPlusMinusBar\((?<value>-?[0-9]{1,3}),\s*"(?<title>[^"]+?)",\s*"(?<className>[^"]+?)",\s*(?<withInner>false|true),\s*"(?<innerText>[^"]+?)"\s*\);<\/script>/gm;
}

/* ------------------------------------------------------------------ geradores */

export interface StarCountOptions {
  goldStars: number;
  whiteStars: number;
  greyStars: number;
  /** Texto do `title` (e o conteúdo, se `textOnly`). */
  title: string;
  className?: string;
  /** Pasta das imagens `TinyStar_Gold.png`, `TinyStar_White.png` e `TinyStar_Grey.png`. */
  imgPath: string;
  /** Só o texto, sem imagens. */
  textOnly?: boolean;
}

/** HTML de uma contagem de estrelas, como `drawStarCount` do jogo. */
export function createStarCount(o: StarCountOptions): string {
  const cls = o.className ? ` class="${escapeAttr(o.className)}"` : "";
  let inner: string;
  if (o.textOnly) {
    inner = escapeText(o.title);
  } else {
    const img = (name: string) => `<img src="${escapeAttr(o.imgPath)}TinyStar_${name}.png" />`;
    inner = img("Gold").repeat(o.goldStars) + img("White").repeat(o.whiteStars) + img("Grey").repeat(o.greyStars);
  }
  return `<div${cls} title="${escapeAttr(o.title)}">${inner}</div>`;
}

export interface ProgressBarOptions {
  /** 0 a 100. */
  value: number;
  /** Inverte as cores: valor baixo fica "full" (ex.: barras em que menos é melhor). */
  inverted?: boolean;
  title: string;
  className?: string;
  /** Texto dentro da barra; omitido = sem div interno. */
  innerText?: string;
}

/** HTML de uma barra de progresso, como `drawProgressBar` do jogo. */
export function createProgressBar(o: ProgressBarOptions): string {
  const cls = o.className ? ` class="${escapeAttr(o.className)}"` : "";
  let inner = "";
  if (o.value > 0) {
    const levels = ["low", "med", "high", "full"];
    const index = o.value < 31 ? 0 : o.value < 71 ? 1 : o.value < 100 ? 2 : 3;
    const level = o.inverted ? levels[3 - index] : levels[index];
    const text = o.innerText !== undefined ? `<div>${escapeText(o.innerText)}</div>` : "";
    inner = `<div class="${level}" style="width: ${o.value}%;">${text}</div>`;
  }
  return `<div${cls} title="${escapeAttr(o.title)}">${inner}</div>`;
}

export interface PlusMinusBarOptions {
  /** -100 a 100. */
  value: number;
  title: string;
  className?: string;
  /** Texto dentro da barra; omitido = sem div interno. */
  innerText?: string;
}

/** HTML de uma barra de mais/menos, como `drawPlusMinusBar` do jogo. */
export function createPlusMinusBar(o: PlusMinusBarOptions): string {
  const cls = o.className ? ` class="${escapeAttr(o.className)}"` : "";
  const text = o.innerText !== undefined ? `<div>${escapeText(o.innerText)}</div>` : "";

  const neg = o.value < 0 ? `<div class="neg" style="width: ${-o.value}%">${text}</div>` : "";
  let pos = "";
  if (o.value > 0) pos = `<div class="pos" style="width: ${o.value}%">${text}</div>`;
  else if (o.value === 0) pos = `<div class="zero">${text}</div>`;

  return `<div${cls} title="${escapeAttr(o.title)}"><div class="negholder">${neg}</div><div class="posholder">${pos}</div></div>`;
}

/* ------------------------------------------------------------------ substituição */

type Groups = Record<string, string>;

/** O objeto de grupos nomeados é sempre o último argumento do callback de `replace`. */
function groupsOf(args: unknown[]): Groups {
  return args[args.length - 1] as Groups;
}

/** Troca os scripts `drawStarCount` do HTML pelas estrelas. */
export function renderStars(html: string): string {
  return html.replace(starsScriptRegex(), (...args: unknown[]) => {
    const g = groupsOf(args);
    return createStarCount({
      goldStars: Number(g.goldStars),
      whiteStars: Number(g.whiteStars),
      greyStars: Number(g.greyStars),
      title: g.starTxt,
      className: g.starClass,
      imgPath: g.imgPath,
      textOnly: g.txtOnly === "true",
    });
  });
}

/** Troca os scripts `drawProgressBar` do HTML pelas barras. */
export function renderProgressBars(html: string): string {
  return html.replace(progressBarScriptRegex(), (...args: unknown[]) => {
    const g = groupsOf(args);
    return createProgressBar({
      value: Number(g.value),
      inverted: g.inverted === "true",
      title: g.title,
      className: g.className,
      innerText: g.withInner === "true" ? g.innerText : undefined,
    });
  });
}

/** Troca os scripts `drawPlusMinusBar` do HTML pelas barras. */
export function renderPlusMinusBars(html: string): string {
  return html.replace(plusMinusBarScriptRegex(), (...args: unknown[]) => {
    const g = groupsOf(args);
    return createPlusMinusBar({
      value: Number(g.value),
      title: g.title,
      className: g.className,
      innerText: g.withInner === "true" ? g.innerText : undefined,
    });
  });
}

/** Aplica `renderStars`, `renderProgressBars` e `renderPlusMinusBars` de uma vez. */
export function renderGameScripts(html: string): string {
  return renderPlusMinusBars(renderProgressBars(renderStars(html)));
}

/* ------------------------------------------------------------------ escape */

// `&` fica como está: o texto vem do HTML do jogo e pode trazer entidades (ex.: `&#233;`),
// que o jogo também insere sem escapar.
function escapeText(text: string): string {
  return text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(text: string): string {
  return escapeText(text).replace(/"/g, "&quot;");
}
