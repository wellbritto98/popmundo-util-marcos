import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import monkey from "vite-plugin-monkey";

/**
 * Identidade do script. Ao criar um script novo a partir deste template, troque
 * estes dois valores: dois scripts com o mesmo id conflitam na mesma página.
 *
 * - SCRIPT_ID (kebab-case, único): vira o namespace do header, o nome do arquivo
 *   gerado, o id do elemento host na página e o prefixo dos logs.
 * - SCRIPT_NAME: nome mostrado no gerenciador de userscripts.
 *
 * Mudar qualquer um dos dois cria outro script para o gerenciador: reinstale o
 * script de dev (e o do build) e remova o antigo.
 */
const SCRIPT_ID = "react-userscript";
const SCRIPT_NAME = "React Userscript";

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
        // O gerenciador identifica o script por name + namespace.
        namespace: `react-userscripts-shadcn/${SCRIPT_ID}`,
        version: "1.0.0",
        description: "Userscript com React, Tailwind e shadcn/ui isolados em Shadow DOM.",
        // Troque pelos sites onde o script deve rodar.
        match: ["https://*.popmundo.com/*"],
        grant: "none",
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
