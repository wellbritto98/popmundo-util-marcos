# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A userscript template (Tampermonkey / Violentmonkey / ScriptCat) built with React 19, Vite 8 + vite-plugin-monkey, Tailwind CSS v4, shadcn/ui and React Router 8 (memory mode), aimed at Popmundo. All code lives in `userscript/`; the repo root holds only docs. `userscript/.agents/skills/shadcn/` (pinned by `skills-lock.json`) is the official shadcn agent skill. README, code comments and commit messages are in Brazilian Portuguese, with Conventional Commits (`feat(escopo): ...`, `chore: ...`). The older Popgram app (Popmundo + Firebase) lives on the `popgram` branch, not on `master`.

## Commands

Run from `userscript/`:

- `npm run dev`: Vite dev server on `localhost:5173` with real HMR via vite-plugin-monkey (see "Dev mode" below).
- `npm run build`: `tsc --noEmit` (type check of `src/` only) and then `vite build`. Output is `dist/<SCRIPT_ID>.user.js` (`dist/react-userscript.user.js` by default), minified (`build.minify: true` in `vite.config.ts`; vite-plugin-monkey's own default is off). The `// ==UserScript==` header stays readable.
- `npm run build:greasyfork`: same build without minification (`--minify false`). Greasy Fork forbids minified code, so use this one to publish there.
- `npx shadcn@latest add <component>`: add a shadcn component (new-york style, no prefix, lucide icons; see `components.json`).

There is no test runner and no linter. `npm run build` is the only check. `vite.config.ts` is covered by `tsconfig.node.json`, which the build script does not type-check (`npx tsc -p tsconfig.node.json --noEmit` does).

**Testing without the game:** the built `dist/*.user.js` with `grant: "none"` is a plain script, so it runs in any page. Load it with a `<script>` tag in a static HTML page that mimics the Popmundo DOM the helpers read (`div.idHolder` with an id, `#notifications`, `#ppm-content > div.box.ofauto.charPresBox` with an `h2` and an avatar div, a theme `<link rel="stylesheet" href="...Theme_Dark.css">`), serve it on localhost and drive it in a browser. `getServerLink()` builds `https://<host>/...`, so requests fail on plain-http localhost; stub `window.fetch` in the page to exercise loaders and the `timedFetch` queue. Selectors, real requests and dev-mode HMR still need the real game.

## Layout of `userscript/src`

- `main.tsx`: creates the host element and shadow root, mounts `App`.
- `App.tsx`: the floating card; its **Abrir** button opens a Dialog that renders the router.
- `script.ts`: script identity (`SCRIPT_ID`, `SCRIPT_NAME`, `scopedId()`), see "Script identity".
- `router/` and `pages/`: in-memory router, layout and pages, see "In-memory router".
- `popmundo/utils/`: Popmundo helpers, see "Popmundo code".
- `lib/`: shadow-root plumbing (`shadow-root.tsx`, `register-css-properties.ts`) and `cn()`.
- `components/ui/`: shadcn components. `dialog.tsx` is patched for the shadow root (portal container, auto-focus, scroll lock, z-index).

## Dev mode

1. Run `npm run dev`. The server listens on `localhost` only, with CORS enabled.
2. Install `http://localhost:5173/__vite-plugin-monkey.install.user.js` in the userscript manager once. It shows up as `server:<SCRIPT_NAME>`, e.g. `server:React Userscript` (the `server:` prefix comes from the plugin's `server.prefix` option). This script has no app code: it loads `__vite-plugin-monkey.entry.js` from the dev server, which imports `src/main.tsx` as ES modules, so HMR works.
3. Chromium 142+ (Chrome, Brave, Edge) blocks public sites from loading anything from localhost. Allow it in the target site's settings → "Apps no dispositivo" (formerly "Acesso ao localhost"/"Acesso à rede local"), or add e.g. `[*.]popmundo.com` under `chrome://settings/content` (or `brave://settings/content`). Without it, the app silently fails to appear.
4. Reload the page once. From then on, saving a file updates the page without a reload.

In dev the code runs as ES modules in the page's own context, so `window` is the host window. The built script runs in the userscript manager's context instead, which differs once grants are enabled (see below).

If the app doesn't appear, look for `__vite-plugin-monkey.entry.js` in DevTools → Network:

| What shows | Cause | Fix |
| --- | --- | --- |
| Not listed | Script not installed, disabled, or `match` doesn't cover the page | Check the manager and `match` |
| "Provisional headers are shown", no response | Browser blocked localhost | Step 3 |
| `(failed)` / `net::ERR_CONNECTION_REFUSED` | Dev server not running | `npm run dev` |
| `200` | Loaded | Check the Console tab for the error |

## Script identity (several scripts from this template)

`SCRIPT_ID` and `SCRIPT_NAME` at the top of `userscript/vite.config.ts` are the script's identity. `SCRIPT_ID` becomes the header `namespace` (`react-userscripts-shadcn/<id>`), the output file name, the page host id (`<id>-host`) and, with `SCRIPT_NAME`, the log prefix. The `define` block injects both into the app, read through `src/script.ts` (`SCRIPT_ID`, `SCRIPT_NAME`, `scopedId(name)`).

Several scripts built from this template can run on the same page only if each has its own `SCRIPT_ID`: the manager identifies a script by name + namespace (a duplicate replaces the other), and `main.tsx` skips mounting when its host id already exists. Anything the app puts on the page (element ids, storage keys, events) must go through `scopedId()`. Changing either value makes it a new script for the manager: reinstall the dev script and remove the old one. The request queue of `@/popmundo/utils` is deliberately shared between scripts (see that folder's `CLAUDE.md`). Each script's card still sits at `bottom-4 right-4`, so two scripts overlap there until one moves.

## Userscript header

The userscript metadata is set in the `monkey({ userscript: {...} })` block of `userscript/vite.config.ts`, not in a header comment. The plugin generates the `// ==UserScript==` block for both the dev script and the build. The `userscript` object takes any standard metadata key, typed by the plugin: `match`, `include`, `exclude`, `icon`, `require`, `resource`, `connect`, `run-at`, `noframes`, `downloadURL`, `updateURL` and so on. Keys it doesn't type go in `$extra`. `name`, `version`, `description` and `author` default to `package.json` values if omitted.

- `match` currently targets `https://*.popmundo.com/*`. Change it to the sites the script should run on.
- After changing any header field, restart `npm run dev` and reinstall the dev script from the install URL. The manager does not pick up header changes on its own.
- `vite-plugin-monkey` must stay the last plugin in the list.
- `build.fileName` sets the output name. `build.metaFileName` can also emit a header-only `.meta.js` for `updateURL`.

### `grant` and the GM_* APIs

The template sets `grant: "none"`, so the script runs with no special privileges. With `"none"` in the list, the plugin emits only `@grant none`, in both dev and build, and ignores any GM_* API the code uses. To use GM_* APIs (`GM_getValue`, `GM_setValue`, `GM_xmlhttpRequest`, `GM_addStyle`, ...):

1. Remove `grant: "none"` from `vite.config.ts` (or list the APIs explicitly). With no `grant`, the build adds an `@grant` line for each GM_* API the bundle uses (`build.autoGrant`, on by default), and the dev script gets every grant.
2. Import the APIs from `$`, the plugin's client alias (`vite-plugin-monkey/dist/client`), already typed through `vite-plugin-monkey/client` in `tsconfig.json`: `import { GM_getValue, GM_setValue, unsafeWindow } from "$";`
3. Restart `npm run dev` and reinstall the dev script.

Once any API is granted, the manager runs the built script in a sandbox: `window` is no longer the page's `window`, so use `unsafeWindow` (from `$`) to reach the page's JavaScript globals. The DOM is still shared, so `document` works as before. `GM_xmlhttpRequest` also needs `connect` entries for the hosts it calls.

## Popmundo code

The template targets Popmundo. Game-specific code lives in `userscript/src/popmundo/`:

- `src/popmundo/utils/`: helpers ported from the `common/` folder of [Popmundo-Utils](https://github.com/ilpersi/Popmundo-Utils) (GPL-3.0): DOM queries, a rate-limited `timedFetch`, character, server/game/skin/language info, the game's notification bar, and rendering of the game's inline star/bar scripts. Import from `@/popmundo/utils`. **Read `src/popmundo/utils/CLAUDE.md` before using or changing it**; it lists the rules the type-check doesn't catch (every request goes through `timedFetch`, no requests on mount, regex factories, game CSS not reaching the shadow root).
- Other Popmundo code (features, hooks, components) goes in `src/popmundo/`, outside `utils/`.
- `src/pages/utils-demo.tsx` is a demo page with a button per helper (route `/utils`).

## In-memory router (pages inside the app)

The card's **Abrir** button opens a Dialog that hosts a React Router 8 data router created with `createMemoryRouter` (`src/router/`). Its history is an array inside the script: it never touches `window.history` or the URL, so the site's own navigation and back button are unaffected, and every script built from the template has its own router.

- `src/router/routes.tsx`: route tree. The root route renders `AppShell` (header with back, route title from `handle.title`, home, pending spinner; `<main>` with the `Outlet`). Pages sit under a pathless route whose `ErrorBoundary` (`RouteError`) keeps errors inside the shell. To add a page: a component in `src/pages/`, a child entry with `path`, `Component`, `handle: { title }` (and optionally `loader` plus `HydrateFallback: PageLoading`), and an `AppLink` to it.
- `src/router/router.ts`: `getAppRouter()` creates the router lazily, on first call. Popmundo reloads the whole page on every game click, so the current path is saved to `sessionStorage` under `scopedId("route")` and restored as `initialEntries: ["/", saved]` (so back still leads home).
- **Create the router only when the user opens the panel** (`AppRouter` in `App.tsx` mounts inside `DialogContent`). Creating it runs the restored route's loader, and loaders may hit the game server; doing that on page load would fire a request on every Popmundo page.
- Loaders fetch game data only through `fetchDocument`/`fetchText` (the shared `timedFetch` queue). Its cache means revisiting a page doesn't refetch; to force fresh data, call `timedFetch.clearCache(url)` and then `useRevalidator().revalidate()` (see `src/pages/character.tsx`).
- **Navigate with `AppLink` (`src/router/app-link.tsx`), not React Router's `<Link>`.** `<Link>` renders `<a href="/path">`, which resolves against the site: Ctrl/middle-click or "open in new tab" opens a broken `popmundo.com/path`. `AppLink` is a `<button>` (supports `asChild`) that calls `navigate()`; `to={-1}` goes back.
- Can-go-back is `location.key !== "default"`: the memory history gives the first entry the key `"default"`.
- Import `RouterProvider` from `react-router/dom` (wires `flushSync`), everything else from `react-router`.

## Architecture: Shadow DOM isolation (no iframe)

The app runs in the page's own `window`, so it can read and change the host DOM directly, but its CSS is sealed inside a shadow root. Several files work together to make this hold:

- `src/main.tsx` appends a host `<div id="<SCRIPT_ID>-host">` to `document.body` (and skips mounting if it already exists), attaches an open shadow root, injects `globals.css`, and mounts React into `#app` inside it, wrapped in `ShadowRootProvider`.
- `import globalsStyle from "./globals.css?style"` (a vite-plugin-monkey feature, typed by `vite-plugin-monkey/style`) yields an `HTMLStyleElement` that is placed in the shadow root and hot-swapped on HMR.
- `src/globals.css` defines the shadcn theme on `:host`, not `:root`, because `:root` does not reach into a shadow root. `:host { all: initial }` cuts inheritance of font, color and so on from the page. Dark mode is the `dark` class on `#app` (`@custom-variant dark (&:is(.dark *))`). `main.tsx` adds it on mount when the game uses its dark skin (`isDarkSkin()` from `@/popmundo/utils`).
- `src/lib/register-css-properties.ts` exists because browsers ignore `@property` inside shadow roots. It parses the injected CSS and calls `CSS.registerProperty` on the document for Tailwind's `--tw-*` properties, and re-runs it through a `MutationObserver` when HMR replaces the style. Without it, shadows, rings and transforms break.
- `src/lib/shadow-root.tsx` exposes `useShadowRoot()` and `usePortalContainer()` (the `#app` element).

## Rules when writing UI

- **Portals:** Radix/shadcn components that portal (Dialog, Popover, Select, DropdownMenu, Tooltip, Sheet, ...) render into `document.body` by default, which puts them outside the shadow root with no styles. Their `Portal` must get `container={usePortalContainer()}`, which is `#app` and not the shadow root itself: a portal placed directly in the shadow root inherits from the host (`all: initial`), so it loses the theme font, color and the `dark` class. When adding such a component with the shadcn CLI, edit its generated `*Portal` wrapper (example in `SHADCN_SETUP.md`), and replace the `radix-ui` and `cn` package imports the CLI may generate with `@radix-ui/react-<name>` and `@/lib/utils`, like the other components.
- **Auto-focus:** inside a shadow root, `document.activeElement` is always the host, so Radix's open auto-focus walks every focusable element (it ends up activating the last tab of a `Tabs`, for example). `DialogContent` overrides `onOpenAutoFocus` to focus the dialog itself; do the same for other focus-trapping components. The Tab-key focus trap can also leak out of the dialog for the same reason. Radix's modal scroll lock has the same problem: it listens for `wheel`/`touchmove` on the document, sees the host as the target and cancels scrolling inside the dialog, so `DialogContent` stops their propagation. Do the same for other modal components (Sheet, AlertDialog).
- **z-index:** the app's floating elements use `z-[2147483647]` to stay above the game page. Overlays and popovers must use the same value, or they render under the card.
- Use Tailwind classes with no prefix (the shadow root already isolates them). Use `cn()` from `@/lib/utils` to merge classes.
- `rem` follows the host page's `<html>` font-size, and Popmundo's is smaller than 16px. The inline PostCSS plugin `remToPx` in `vite.config.ts` rewrites every `rem` in the app's CSS declarations to `px` (1rem = 16px), in dev and build; media queries keep `rem` (there it is always the browser default). Use `px` in inline `style` props, which the plugin doesn't see. To check, grep the built `dist/*.user.js` for `rem`: only media queries and class names should remain.
- Sites with a strict CSP may block the dev script served from localhost. The production build is not affected.
- `@/` is an alias for `userscript/src/` (set in both `vite.config.ts` and `tsconfig.json`). Use `log()` from `src/utils.ts` for prefixed console output.

## Runtime limits (check before adding a dependency or feature)

The output is one JavaScript file that runs inside the Popmundo tab. Node exists only at dev/build time (Node >= 22.22, required by React Router 8). The README's "Limitações" section has the user-facing version.

- **No Node, no server at runtime.** Node built-ins (`fs`, `path`, `child_process`, `net`, `os`, Node `crypto`, `process`, `Buffer`) don't exist; Vite only warns ("externalized for browser compatibility") and the code breaks when it runs. Reject server-only packages (DB drivers, Prisma, Firebase Admin, Express, nodemailer, sharp) and server features (RSC, Server Actions, SSR, Next.js/Remix, React Router framework mode). `import.meta.env` and `define` values are baked in at build time.
- **Network:** same-origin Popmundo requests carry the session cookies and must go through `timedFetch`. Other domains are subject to CORS; bypassing it means `GM_xmlhttpRequest`, which requires dropping `grant: "none"` and adding `connect`. Mixed content and the site's CSP apply. OAuth redirects would navigate the game tab away; use popup flows.
- **Storage** belongs to the game's origin and is shared with the site and other scripts (use `scopedId()` keys). Each game server is its own origin (`74.popmundo.com` vs `91.popmundo.com`), so storage doesn't carry across servers; `GM_setValue` does (needs grants).
- **Shadow DOM breaks some libraries:** CSS-in-JS and anything that injects styles into `document.head` (styled-components, emotion, some toasts/date pickers) needs to be pointed at the shadow root; libraries that `document.querySelector` their own nodes can't see inside it; outside-click, focus and scroll-lock logic sees the host as the event target (see the Dialog fixes above). Chrome ignores `@font-face` inside a shadow root, so custom fonts must be declared on the page document.
- **Single bundle** (~465 kB minified) parsed on every Popmundo page load: weigh dependency size. Dynamic `import()`/`React.lazy` switch the output to SystemJS, fetched from jsDelivr via `@require` unless `build.systemjs: "inline"`; it is still one file. No `public/` folder: assets become data URLs or come from a CDN. Workers only inline (`?worker&inline`), no Service Workers; WASM must be inlined and may hit the CSP. Each script bundles its own React.
- **Every game click reloads the page** and unmounts the app; persist what must survive in `sessionStorage`/`localStorage`. App pages have no URL. Never fetch on mount.
- **Nothing in the bundle is secret**: no API keys or tokens. With `grant: "none"`, page scripts can read and change the script's globals.
