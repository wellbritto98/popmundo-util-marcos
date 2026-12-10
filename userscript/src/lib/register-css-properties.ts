/**
 * O Tailwind v4 declara variáveis como `--tw-shadow` e `--tw-ring-shadow`
 * com `@property`. O navegador ignora `@property` dentro de um shadow root,
 * então essas variáveis ficam sem valor inicial e sombras, rings e
 * transforms quebram.
 *
 * Esta função lê os `@property` do CSS e os registra no documento com
 * `CSS.registerProperty`. Isso só cria as variáveis `--tw-*`; não aplica
 * estilo nenhum na página hospedeira.
 */
export function registerCssProperties(style: HTMLStyleElement) {
  const register = () => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(style.textContent ?? "");
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSPropertyRule)) continue;
      try {
        CSS.registerProperty({
          name: rule.name,
          syntax: rule.syntax,
          inherits: rule.inherits,
          initialValue: rule.initialValue ?? undefined,
        });
      } catch {
        // Já registrada (por uma atualização de HMR ou pela própria página).
      }
    }
  };

  register();
  // No modo dev o HMR troca o conteúdo do <style>; novas classes podem trazer novos @property.
  new MutationObserver(register).observe(style, { childList: true, characterData: true, subtree: true });
}
