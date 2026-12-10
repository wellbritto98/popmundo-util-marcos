# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Popmundo Utils v2: a userscript (Tampermonkey / Violentmonkey / ScriptCat) for the browser game Popmundo, a floating panel with six tools (band maintenance, company maintenance, show capturer, blog control, travel assistant, character interaction). It is a rewrite of a 6212-line single-file v1 script, built from the `react-userscripts-shadcn` template: React 19, Vite 8 + vite-plugin-monkey, Tailwind CSS v4, shadcn/ui and React Router 8 (memory mode), inside a shadow DOM.

**The conversion is in progress.** Read `docs/plano-conversao.md` (plan, decisions, phase order, what is verified in the game) and `docs/analise-v1.3.6.md` (what each v1 module does: selectors, storage keys, requests, bugs, what still needs checking in the live game) before working on a module. Phases 0 to 4 (foundation, band and company maintenance, show capturer, blog control, travel assistant) are done; modules not yet converted show a "Em conversão" page (`ready: false` in `src/popmundo/modules.ts`). The v1 source is not in this repo.

All code lives in `userscript/`; the repo root holds docs. `userscript/.agents/skills/shadcn/` (pinned by `skills-lock.json`) is the official shadcn agent skill. README, code comments and commit messages are in Brazilian Portuguese, with Conventional Commits (`feat(escopo): ...`, `chore: ...`).

## Commands

Run from `userscript/`:

- `npm run dev`: Vite dev server on `localhost:5173` with real HMR via vite-plugin-monkey (see "Dev mode").
- `npm run build`: `tsc --noEmit` (type check of `src/` only) and then `vite build`. Output is `dist/popmundo-utils.user.js`, minified; the `// ==UserScript==` header stays readable.
- `npm run build:greasyfork`: same build without minification (`--minify false`), for Greasy Fork, which forbids minified code.
- `npx shadcn@latest add <component>`: add a shadcn component (new-york style, no prefix, lucide icons; see `components.json`). Then fix its portal and imports (see "Rules when writing UI").

There is no test runner and no linter. `npm run build` is the only check. `vite.config.ts` is covered by `tsconfig.node.json`, which the build does not type-check (`npx tsc -p tsconfig.node.json --noEmit` does).

**Testing without the game:** load the built `dist/popmundo-utils.user.js` with a `<script>` tag in a static HTML page that mimics the Popmundo DOM (`div.idHolder` with an id, `#notifications`, `#ppm-content`, a theme `<link rel="stylesheet" href="...Theme_Dark.css">`, and the forms/tables the module reads), served on localhost and driven in a browser. The script uses GM_* grants, so the page must define `window.GM_getValue`/`GM_setValue`/`GM_deleteValue`/`GM_listValues` **before** the script tag (a few lines over `localStorage` with a prefix is enough; the bundle reads them as globals). A static server rejects POST, so stub `window.fetch` with a fake game server (route by `pathname`, keep its state in `localStorage` so it survives reloads, and set `Object.defineProperty(response, "url", { value: "https://74.popmundo.com" + path })`, since `loadPage` rejects responses whose final URL isn't a numbered game host). Selectors, real postbacks and dev-mode HMR still need the real game. Saved real game pages go in `paginas-jogo/` at the repo root, which is gitignored (they carry character names and ids; the repo is public). On the author's machine they were saved with the local `popmundo-mcp` client, read-only GETs only, with the user's permission; never request action paths (`MoveToLocale`, `PayMembers`...). A mock page can serve those real files as `fetch` responses to check selectors and POST bodies against the real markup; that caught real bugs in phases 2 and 3.

## Layout of `userscript/src`

- `main.tsx`: creates the host element and shadow root, mounts `App`, runs the one-time v1 data import and resumes an interrupted run.
- `App.tsx`: the launcher button (bottom-left) and the floating panel that hosts the router.
- `script.ts`: script identity (`SCRIPT_ID`, `SCRIPT_NAME`, `SCRIPT_VERSION`, `scopedId()`).
- `components/floating-panel.tsx`: non-modal panel and its open/closed state. `components/run-status.tsx`: the current-run bar shown under the panel header.
- `lib/storage.ts`: persistent data in the manager's storage. `lib/run.ts`: the run engine. `lib/page-style.ts`: CSS for elements injected into the game page. `lib/shadow-root.tsx`, `lib/register-css-properties.ts`: shadow-root plumbing; `lib/utils.ts`: `cn()`.
- `router/` and `pages/`: in-memory router, layout and pages.
- `popmundo/modules.ts`: the six modules (route, phase, `ready`). `popmundo/keys.ts`: storage key names and shared data types. `popmundo/legacy-import.ts`: v1 import. `popmundo/tasks.ts`: run-definition registry. `popmundo/utils/`: generic Popmundo helpers.
- `components/ui/`: shadcn components. `dialog.tsx` is patched for the shadow root; use it for confirmations.

## Dev mode

1. Run `npm run dev`. The server listens on `localhost` only, with CORS enabled.
2. Install `http://localhost:5173/__vite-plugin-monkey.install.user.js` in the userscript manager once. It shows up as `server:Popmundo Utils`. It has no app code: it loads `__vite-plugin-monkey.entry.js` from the dev server, which imports `src/main.tsx` as ES modules, so HMR works. The dev script gets every grant.
3. Chromium 142+ (Chrome, Brave, Edge) blocks public sites from loading anything from localhost. Allow it in the site's settings → "Apps no dispositivo" (formerly "Acesso ao localhost"/"Acesso à rede local"), or add `[*.]popmundo.com` under `chrome://settings/content` (or `brave://settings/content`). Without it, the app silently fails to appear.
4. Reload the page once. From then on, saving a file updates the page without a reload.

In dev the code runs as ES modules in the page's own context, so `window` is the page window. The built script runs in the manager's sandbox (see "`grant` and the sandbox"), so test sandbox-sensitive code with the build too.

If the app doesn't appear, look for `__vite-plugin-monkey.entry.js` in DevTools → Network:

| What shows | Cause | Fix |
| --- | --- | --- |
| Not listed | Script not installed, disabled, or `match` doesn't cover the page | Check the manager and `match` |
| "Provisional headers are shown", no response | Browser blocked localhost | Step 3 |
| `(failed)` / `net::ERR_CONNECTION_REFUSED` | Dev server not running | `npm run dev` |
| `200` | Loaded | Check the Console tab for the error |

## Script identity and coexistence with v1

`SCRIPT_ID` (`popmundo-utils`), `SCRIPT_NAME` (`Popmundo Utils`) and `SCRIPT_VERSION` at the top of `userscript/vite.config.ts` are injected into the app by `define` and read through `src/script.ts`. `SCRIPT_ID` is the output file name, the page host id (`popmundo-utils-host`) and the prefix of every storage key and page id (`scopedId()`): **changing it orphans all saved data.** Bump `SCRIPT_VERSION` for releases (it is the header `@version` and shows on the Sobre page).

The header name is the same as v1's but the namespace is not (`github.com/wellbritto98/popmundo-util-marcos`), so the manager keeps both installed and both run. Users open v2 once (the import runs) and then remove v1; the Sobre page says so.

## Userscript header

Set in the `monkey({ userscript: {...} })` block of `userscript/vite.config.ts`, not in a header comment; the plugin generates the `// ==UserScript==` block for dev and build. Any standard metadata key is typed (`match`, `connect`, `require`, `run-at`, ...); untyped keys go in `$extra`.

- `match` covers `https://*.popmundo.com/*` and `http://*.popmundo.com/*`.
- `noframes: true`: the script never boots inside iframes. v1 had no `@noframes` and booted a full copy of itself in every iframe it created; keep it off even if a module ends up driving an iframe (the panel controls it through `contentDocument`).
- After changing any header field, restart `npm run dev` and reinstall the dev script. `vite-plugin-monkey` must stay the last plugin.

### `grant` and the sandbox

`grant` lists `GM_getValue`, `GM_setValue`, `GM_deleteValue`, `GM_listValues` and `unsafeWindow` explicitly. Add an API to the list when code starts using it (e.g. `GM_xmlhttpRequest`, which also needs `connect`). Import GM APIs from `$` (`import { GM_getValue } from "$"`, typed through `vite-plugin-monkey/client`).

With grants the built script runs in the manager's sandbox: `window` is not the page's `window`. Page JavaScript globals (`__doPostBack`, game functions) are reachable only through `unsafeWindow`; the DOM, `document`, `localStorage` and `sessionStorage` are shared with the page. Don't use `instanceof HTMLSelectElement` and friends on page or parsed elements (the class may come from another realm); compare `tagName`. The `timedFetch` queue lives on `unsafeWindow`.

## Data: storage and the v1 import

- **Persistent data** goes through `src/lib/storage.ts` (`readValue`, `writeValue`, `usePersistedState`; `usePersistedState` re-renders when the same tab writes the key elsewhere, e.g. a running task, via `subscribeValue`), backed by `GM_getValue`/`GM_setValue`: private to the script and shared by all game hosts. Module data is global (`74.popmundo.com`, `91.popmundo.com`... are assumed to be hosts of one game that a player may land on at different logins; to confirm), keyed by character id where it belongs to a character; dedupe URLs by path, not full URL (`showKey`). `storageKey(name, "server")` adds the host; use it only for things tied to one origin, like the import flags. Define every key in `src/popmundo/keys.ts`.
- **Tab-scoped state** (the running task, panel open/closed, current route) goes in `sessionStorage` with `scopedId()` keys, so it survives the game's page reloads but not into another tab.
- **v1 import** (`src/popmundo/legacy-import.ts`): GM storage is per installed script, so v2 cannot read v1's; but v1 wrote everything to the page's `localStorage` too (per origin). On mount, v2 copies shows (`popmundo_shows_capturados_v1`), interaction priorities (`<myCharId>-interact-<targetId>`) and the blog tab into its own keys, never overwriting v2 data and never deleting v1's. **Each kind is imported only once its module is `ready`** (until then users keep using v1 for that module, and v1 keeps writing), then flagged per host. It only reads local storage, so running it on mount is allowed. When converting a module that owns one of these kinds, setting `ready: true` turns its import on.

## Run engine (`src/lib/run.ts`)

Every game click reloads the page and unmounts the app, so long tasks (capturing shows, repairing companies, interacting) are written as steps over a serializable state:

- A module defines `registerRun({ id, title, describe?, step, stepTimeoutMs? })`; `step(state, ctx)` does one unit of work and returns `{ state, done? }`. Import the definition from `src/popmundo/tasks.ts` so a run can resume after a reload. Start it with `startRun(def, initialState)` from a click handler; `useRun()` reads the current run in components.
- The record lives in `sessionStorage` and is saved after every step. `main.tsx` calls `resumeRun()` on mount: a run the player started continues on its own after a reload (decided with the user: auto-resume only for a run they started, only in the same tab, Stop always visible).
- One run at a time in the whole script; `startRun` throws if one is running. A Web Lock makes sure only one tab runs it (opening a link in a new tab copies `sessionStorage`; the copy is marked stopped).
- **Interrupted steps:** before a step runs, its name is saved in `inFlight`. If the page reloaded mid-step, the step is called again with `ctx.interrupted = true`. It must re-read the game page and decide from it, never resend a POST blindly; this matters most for actions that spend money.
- **Pass `ctx.signal` to every request** (`loadPage(url, { signal })`, `clickButton(page, button, {}, { signal })`, `timedFetch.request(url, { signal })`). Each step gets its own signal, aborted on Stop, on timeout (60 s by default) and on error; a request still waiting in the queue is then never sent, so a step that does GET-then-POST doesn't post after Stop. After abort, the step's result and its `ctx` calls are discarded. A `SessionLostError` (see `aspnet.ts`) ends the run with a "session dropped" message.
- `RunStatusBar` (under the panel header) and the launcher show the current run on every page.

## Popmundo code

- `src/popmundo/utils/`: generic helpers (DOM queries, the rate-limited `timedFetch`, character, server/game/skin/language, the game's notification bar, rendering of inline star/bar scripts, and ASP.NET form posts), partly ported from [Popmundo-Utils](https://github.com/ilpersi/Popmundo-Utils) (GPL-3.0). Import from `@/popmundo/utils`. **Read `src/popmundo/utils/CLAUDE.md` before using or changing it.** Plain TypeScript: no React, no GM_*.
- **Every request goes through `timedFetch`** (`fetchText`, `fetchDocument`, or `loadPage`/`clickButton`/`postBack`/`selectAndPostBack` from `aspnet.ts`), 750 ms apart, shared with other template scripts on the page. Popmundo disconnects clients that request too much. No request on mount or when a page of the panel opens: only after a click (the one exception is resuming a run the player started).
- **Acting in the background:** `loadPage(gamePageUrl(path))` → find the control in `page.doc` → `clickButton`/`postBack`/`selectAndPostBack` → confirm with `fetchPageNotification()`. For "one button on a page" actions use `runButtonAction` from `src/popmundo/actions.ts` (button missing = nothing to do; button still there after the POST = uncertain); it is safe to repeat after a reload because it re-reads the page. Build page URLs with `gamePageUrl`, never `getServerLink` (its trailing slash breaks relative form actions). `div.idHolder` holds the id of the page's entity (band, character), not the player's. Pick options with `selectOption` (exact match only) and abort when something doesn't match instead of falling back; v1's fuzzy matching is a documented source of wrong purchases.
- **Actions that only exist as page JavaScript** (the blog bookmark icon's `toggleBookmark`): `withHiddenFrame` from `src/lib/hidden-frame.ts` loads the page in a fresh hidden iframe through the `timedFetch` queue (`timedFetch.schedule`), lets you act on its `contentDocument`, and removes it. Use it only when no request can be replayed by fetch, and only act when the control's state is read for sure.
- **Stars and bars** on game pages are drawn by inline scripts, which don't run in a fetched document: pass `transformHtml: renderGameScripts` to `loadPage` and read the `title` of the rendered element (`cellValue` in `src/popmundo/shows/parse.ts`).
- Planned, pending the user's approval of the behaviour-change list (decision 4 in `docs/plano-conversao.md`): actions that spend money (paying staff, chartering a jet, buying a ticket, starting a trip) get a confirmation Dialog showing the amount read from the page. Check the approved list before porting a module.
- Module code (run definitions, parsing, page injections) goes in `src/popmundo/<area>/` (e.g. `band/maintenance-task.ts`, `company/maintenance-task.ts`) and the panel page in `src/pages/`; use `StartRunButton` and `RunLog` from `src/components/` for task pages. To ship a module: register its task in `src/popmundo/tasks.ts`, add its page to `MODULE_PAGES` in `src/router/routes.tsx`, set `ready: true` in `src/popmundo/modules.ts`.

## Panel and router

The launcher (bottom-left, shows run status) opens a non-modal floating panel (`components/floating-panel.tsx`) that hosts a React Router 8 data router created with `createMemoryRouter` (`src/router/`). The game stays clickable with the panel open. Open/closed is kept in `sessionStorage`. Its history is an array inside the script: it never touches `window.history` or the URL.

- `src/router/routes.tsx`: route tree. The root route renders `AppShell` (header with back, route title from `handle.title`, home, close; `RunStatusBar`; `<main>` with the `Outlet`). Pages sit under a pathless route whose `ErrorBoundary` keeps errors inside the shell. Each module in `MODULES` gets a route; when a module is converted, point its route at the module page and set `ready: true`.
- `src/router/router.ts`: `getAppRouter()` creates the router lazily. The current path is saved to `sessionStorage` under `scopedId("route")` and restored as `initialEntries: ["/", saved]`.
- **Create the router only when the panel opens** (`AppRouter` in `App.tsx` mounts inside the panel): creating it runs the restored route's loader. Prefer click-triggered fetches over loaders anyway.
- **Navigate with `AppLink` (`src/router/app-link.tsx`), not `<Link>`**: `<Link>` renders `<a href="/path">`, which resolves against the game site. `to={-1}` goes back. Can-go-back is `location.key !== "default"`.
- Import `RouterProvider` from `react-router/dom`, everything else from `react-router`.

## Architecture: Shadow DOM isolation (no iframe)

- `src/main.tsx` appends `<div id="popmundo-utils-host">` to `document.body` (skips if it exists), attaches an open shadow root, injects `globals.css`, and mounts React into `#app` inside it, wrapped in `ShadowRootProvider`.
- `import globalsStyle from "./globals.css?style"` yields an `HTMLStyleElement` placed in the shadow root and hot-swapped on HMR.
- `src/globals.css` defines the shadcn theme on `:host` (`:root` doesn't reach into a shadow root); `:host { all: initial }` cuts inheritance from the page. Dark mode is the `dark` class on `#app`, added on mount when the game uses its dark skin (`isDarkSkin()`).
- `src/lib/register-css-properties.ts` registers Tailwind's `--tw-*` `@property` rules on the document (browsers ignore `@property` inside shadow roots). Without it, shadows, rings and transforms break.
- **Elements injected into the game page** (blog comment indicators, the priority column on Relationships) live outside the shadow root: Tailwind doesn't reach them. Style them with `injectPageStyle(name, css)` from `src/lib/page-style.ts` and `scopedId()` class names.

## Rules when writing UI

- **Portals:** Radix/shadcn components that portal (Dialog, Popover, Select, DropdownMenu, Tooltip, Sheet, ...) render into `document.body` by default, outside the shadow root with no styles. Their `Portal` must get `container={usePortalContainer()}` (the `#app` element, not the shadow root, which would inherit `all: initial`). When adding one with the shadcn CLI, edit its `*Portal` wrapper (example in `SHADCN_SETUP.md`) and replace the `radix-ui`/`cn` package imports with `@radix-ui/react-<name>` and `@/lib/utils`.
- **Auto-focus / scroll lock:** inside a shadow root, `document.activeElement` is the host, so Radix's open auto-focus walks every focusable element; `DialogContent` overrides `onOpenAutoFocus` to focus itself. Radix's modal scroll lock sees the host as the event target and cancels wheel scrolling, so `DialogContent` stops `wheel`/`touchmove` propagation. Do the same in other focus-trapping or modal components. Outside-click checks must use `event.composedPath()`, not `contains(event.target)`.
- **z-index:** floating elements use `z-[2147483647]`. Dialogs over the panel use the same value (later in the DOM wins).
- Tailwind classes with no prefix; `cn()` from `@/lib/utils` to merge.
- `rem` follows the page's `<html>` font-size, smaller than 16px on Popmundo; the PostCSS plugin `remToPx` in `vite.config.ts` rewrites `rem` to `px` in the app CSS (not media queries). Use `px` in inline `style` props.
- `@/` is an alias for `userscript/src/`. Use `log()` from `src/utils.ts` for prefixed console output; notify the player with `notifySuccess`/`notifyError` (the game's bar), never `alert`.

## Runtime limits (check before adding a dependency or feature)

The output is one JavaScript file that runs inside the Popmundo tab. Node exists only at dev/build time (Node >= 22.22, required by React Router 8).

- **No Node, no server at runtime.** Node built-ins don't exist; Vite only warns ("externalized for browser compatibility") and the code breaks when it runs. Reject server-only packages and server features (RSC, SSR, React Router framework mode). `define` values are baked in at build time.
- **Network:** same-origin Popmundo requests carry the session cookies and go through `timedFetch`. Other domains are subject to CORS; bypassing it means `GM_xmlhttpRequest` plus a `connect` entry.
- **Shadow DOM breaks some libraries:** CSS-in-JS that injects into `document.head`, libraries that `document.querySelector` their own nodes, outside-click/focus/scroll-lock logic. Chrome ignores `@font-face` inside a shadow root.
- **Single bundle** (~400 kB minified) parsed on every Popmundo page load: weigh dependency size. Dynamic `import()` switches the output to SystemJS. No `public/` folder. Workers only inline.
- **Every game click reloads the page** and unmounts the app: anything that must survive goes to `sessionStorage` or the run engine.
- **Nothing in the bundle is secret.**
