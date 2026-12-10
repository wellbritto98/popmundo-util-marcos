# CLAUDE.md — `src/popmundo/utils`

Funções auxiliares para ler e mexer em páginas do Popmundo. É TypeScript puro: sem React, sem shadcn, sem `chrome.*`, sem GM_*. Importe sempre pelo barrel:

```ts
import { getMyID, notifySuccess, fetchDocument, qsText } from "@/popmundo/utils";
```

Outras coisas do Popmundo que não forem utilitários genéricos (features, hooks, componentes) ficam fora desta pasta, em `src/popmundo/`.

## Origem e licença

Adaptado da pasta `common/` do [Popmundo-Utils](https://github.com/ilpersi/Popmundo-Utils), de ilpersi (extensão de Chrome, GPL-3.0, mesma licença deste repo). Cada arquivo traz um cabeçalho com o crédito; mantenha esse cabeçalho em arquivos derivados de lá.

Lá a lib eram classes globais injetadas pelo `manifest.json` (`Utils`, `CssSelectorHelper`, `TimedFetch`, `Notifications`). Aqui viraram módulos ES com funções tipadas. Mapa dos nomes:

| Popmundo-Utils | Aqui |
| --- | --- |
| `new CssSelectorHelper(sel).getSingle()` / `.getAll()` / `.getText()` / `.getAttribute()` / `.exists()` / `.prettyPrint()` | `qs`, `qsa` (array), `qsText`, `qsAttr`, `exists`, `prettyPrint` |
| `new TimedFetch().fetch(url, opts, useCache)` | `timedFetch.fetch(...)`, `fetchText(...)`, `fetchDocument(...)` |
| `Utils.getMyID/getMyName/getCharacterPictureURL/parseCharacterGame` | mesmos nomes, em `character.ts` |
| `Utils.getServerLink/isGreatHeist/getGameCode/getPopupTheme/parseGameLanguage/getGameLanguage` | mesmos nomes, em `game.ts`, mais `getServerHost`, `getSkin`, `isDarkSkin`, `getCachedGameLanguage` |
| `Utils.starsJSRE` + `Utils.createStarCount` (e barras) | `starsScriptRegex()` + `createStarCount({...})`, ou direto `renderGameScripts(html)` |
| `new Notifications().notifySuccess(id, texto)` | `notifySuccess(texto, id?)` (ordem invertida) |
| `getPageNotifications(fetcher)` | `fetchPageNotification(fetcher?)` |
| `Utils.sleep/cycle/shuffle` | `sleep`, `cycle`, `shuffle` em `misc.ts` |

Não foram portados, por dependerem da extensão: listas de exclusão em `chrome.storage.sync` (shards, migração), `getMyCharDetails` (service worker), `collectDiagnostics`, `Scoring` (opções da extensão + `color.js`) e `Logger` (o template já tem `log()` em `src/utils.ts`).

## Arquivos

- `dom.ts`: atalhos de `querySelector`. As funções que leem a página (em `dom.ts`, `character.ts` e `game.ts`) aceitam `root: ParentNode = document`, para funcionar tanto na página atual quanto num `Document` vindo de `fetchDocument`. Mantenha essa convenção em funções novas desse tipo. Exceção: as de `notifications.ts` sempre usam a barra da página atual.
- `fetch.ts`: `TimedFetch` e a instância única `timedFetch`.
- `character.ts`: dados do personagem lidos do DOM.
- `game.ts`: servidor, jogo (Popmundo x The Great Heist), skin e idioma.
- `render.ts`: troca scripts inline de estrelas e barras por HTML.
- `notifications.ts`: barra `#notifications` do jogo.
- `misc.ts`: genéricos.

## Regras que o type-check não pega

- **A fila do `timedFetch` é da página, não do script.** O estado (fila, intervalo, cache) fica em `window.__ppmUtilsFetchQueue_v1__` (ou no `unsafeWindow`, com grants), então todos os scripts que usam esta lib na página dividem o mesmo ritmo. O formato do estado é um contrato entre versões da lib: se mudar `FetchQueueState`, troque o `_v1` da chave. `delay` e `clearCache()` afetam todos os scripts. O compartilhamento só é garantido entre scripts no contexto da página (`grant: "none"` e modo dev).
- **Toda requisição ao servidor passa pelo `timedFetch`.** O Popmundo desconecta quem faz requisições demais. Nada de `fetch` direto, nada de requisição ao montar o app ou ao abrir um componente: só depois de uma ação do usuário. Use `useCache = false` para ações e envio de formulários. O script roda em todas as páginas de uma conta logada.
- **`fetchPageNotification` é um POST** e `getGameLanguage` pode buscar uma página; trate os dois como requisições.
- **Regex com `/g` são factories** (`starsScriptRegex()` etc.), não constantes, porque uma instância compartilhada guarda `lastIndex` entre chamadas. Não transforme em constantes de módulo.
- **O HTML de `render.ts` e as notificações usam o CSS do jogo.** Esse CSS não entra no shadow root do app: barras e estrelas inseridas dentro do app aparecem sem estilo. Insira no DOM da página para ter o visual do jogo, ou mostre os valores com componentes do app.
- **As notificações ficam no DOM da página**, atrás de um Dialog modal do app. `#notifications` é procurado a cada chamada, porque pode não existir quando o script carrega. Sem a barra, `notify*` cai num `alert()`.
- **`sessionStorage` e `localStorage` são da página do jogo.** Use chaves com o prefixo `ppm-utils:`.
- **Seletores dependem do HTML do jogo** (`div.idHolder`, `#ppm-content > div.box.ofauto.charPresBox`, `#notifications`, `select[id$="ddlLanguage"]`...). Se uma função devolver vazio, confira o seletor na página real antes de mudar a lógica. `getMyName` e `getCharacterPictureURL` só funcionam em páginas de personagem.
- `tsconfig` usa `lib: ES2020`: nada de `replaceAll` ou `.at()`.

## Testar

Não há testes automatizados. A página de demonstração (`src/pages/utils-demo.tsx`, rota `/utils` do app) tem um botão para cada área; teste no jogo com `npm run dev`.

`render.ts`, `misc.ts` e `fetch.ts` não dependem da página e rodam no Node 22+ com `node --experimental-strip-types` a partir de um script que importe o arquivo. Os imports internos não têm extensão (`./misc`), então o Node não os resolve: copie os arquivos e ajuste o import para `./misc.ts`, ou importe só `render.ts`/`misc.ts`, que não importam nada.
