import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import monkey from "vite-plugin-monkey";

/**
 * Identidade do script. Dois scripts com o mesmo id conflitam na mesma página.
 *
 * - SCRIPT_ID (kebab-case, único): vira o nome do arquivo gerado, o id do elemento
 *   host na página, o prefixo das chaves de storage (`scopedId`) e dos logs.
 * - SCRIPT_NAME: nome mostrado no gerenciador de userscripts.
 *
 * Mudar o SCRIPT_ID muda todas as chaves de storage: os dados salvos deixam de aparecer.
 * Mudar o SCRIPT_NAME ou o namespace cria outro script para o gerenciador.
 */
const SCRIPT_ID = "popmundo-utils";
const SCRIPT_NAME = "Popmundo Utils";
const SCRIPT_VERSION = "2.0.0";

/**
 * Converte `rem` em `px` (1rem = 16px) nas declarações do CSS do app.
 *
 * O `rem` é relativo ao `font-size` do `<html>` da página, e o shadow root não muda isso.
 * O Popmundo usa um valor menor que 16px, o que deixava todo o Tailwind/shadcn miúdo.
 * Com px, o app fica do mesmo tamanho em qualquer site. Media queries ficam em rem,
 * porque nelas o rem já é o padrão do navegador.
 */
const remToPx = {
  postcssPlugin: "rem-to-px",
  Declaration(decl: { value: string }) {
    if (!decl.value.includes("rem")) return;
    decl.value = decl.value.replace(/(-?\d*\.?\d+)rem\b/g, (_, n: string) => `${parseFloat(n) * 16}px`);
  },
};

export default defineConfig({
  // Disponíveis no código do app (veja src/script.ts).
  define: {
    __SCRIPT_ID__: JSON.stringify(SCRIPT_ID),
    __SCRIPT_NAME__: JSON.stringify(SCRIPT_NAME),
    __SCRIPT_VERSION__: JSON.stringify(SCRIPT_VERSION),
  },
  css: {
    postcss: { plugins: [remToPx] },
  },
  build: {
    // O vite-plugin-monkey desliga a minificação por padrão, porque o Greasy Fork proíbe
    // código minificado. Aqui fica ligada; para publicar lá, use `npm run build:greasyfork`.
    minify: true,
  },
  plugins: [
    react(),
    tailwindcss(),
    // vite-plugin-monkey precisa ser o último plugin.
    monkey({
      entry: "src/main.tsx",
      userscript: {
        name: SCRIPT_NAME,
        // O gerenciador identifica o script por name + namespace. O nome é o mesmo do
        // script antigo (v1.x), mas o namespace não: os dois ficam instalados lado a lado
        // até o usuário remover o antigo.
        namespace: `github.com/wellbritto98/popmundo-util-marcos`,
        version: SCRIPT_VERSION,
        description: "Painel unificado Popmundo Utils: banda, companhia, viagem, interação e blog.",
        match: ["https://*.popmundo.com/*", "http://*.popmundo.com/*"],
        // Nunca dentro de iframes: a v1 subia uma cópia inteira de si em cada iframe que criava.
        noframes: true,
        // Os dados ficam no storage do gerenciador (src/lib/storage.ts), como na v1. Com
        // grants, o script roda no sandbox: globais da página só por `unsafeWindow`.
        grant: ["GM_getValue", "GM_setValue", "GM_deleteValue", "GM_listValues", "unsafeWindow"],
      },
      build: {
        fileName: `${SCRIPT_ID}.user.js`,
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
