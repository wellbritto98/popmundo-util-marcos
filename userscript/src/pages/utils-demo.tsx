import { useState } from "react";
import { Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  areNotificationsLoading,
  clearNotifications,
  cycle,
  exists,
  fetchDocument,
  fetchPageNotification,
  getCachedGameLanguage,
  getCharacterPictureURL,
  getGameCode,
  getGameLanguage,
  getMyID,
  getMyName,
  getNotificationsText,
  getPopupTheme,
  getServerHost,
  getServerLink,
  getSkin,
  hideAllNotifications,
  isGreatHeist,
  notifyError,
  notifyNormal,
  notifySuccess,
  parseCharacterGame,
  parseGameLanguage,
  prettyPrint,
  qs,
  qsa,
  qsText,
  renderGameScripts,
  shuffle,
  sleep,
  timedFetch,
} from "@/popmundo/utils";
import { scopedId } from "@/script";

/**
 * Página de demonstração do `@/popmundo/utils`: um botão para cada função, com o
 * resultado no painel de saída. Os botões marcados com "requisição" falam com o
 * servidor do jogo (sempre pelo `timedFetch`); nenhum faz ação no jogo.
 */

interface OutputEntry {
  id: number;
  label: string;
  value: string;
  error?: boolean;
}

const SAMPLE_HTML = [
  '<script type="text/javascript">drawProgressBar(45, false, "45%", "progressBar", true, "45%");</script>',
  '<script type="text/javascript">drawProgressBar(20, true, "20%", "progressBar", false, "20%");</script>',
  '<script type="text/javascript">drawPlusMinusBar(-30, "-30%", "plusMinusBar", false, "-30%");</script>',
  '<script type="text/javascript">drawStarCount(3, 1, 1, "Exemplo (12/26)", "", "", true);</script>',
].join("\n");

const RENDER_DEMO_ID = scopedId("render-demo");
const CHARACTER_PATH = "/World/Popmundo.aspx/Character";

function format(value: unknown): string {
  if (value === undefined) return "undefined";
  if (typeof value === "string") return JSON.stringify(value);
  return JSON.stringify(value, null, 2);
}

export function UtilsDemoPage() {
  const [output, setOutput] = useState<OutputEntry[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [selector, setSelector] = useState("div.idHolder");
  const [pictureUrl, setPictureUrl] = useState("");

  const push = (label: string, value: string, error = false) =>
    setOutput((prev) => [{ id: Date.now() + Math.random(), label, value, error }, ...prev].slice(0, 50));

  /**
   * Roda uma função (sync ou async) e mostra o retorno, ou o erro, na saída.
   * Enquanto uma requisição roda, os botões de requisição ficam desabilitados.
   */
  const run = async (label: string, fn: () => unknown, opts: { request?: boolean; raw?: boolean }) => {
    if (opts.request) setBusy(label);
    try {
      const value = await fn();
      push(label, opts.raw ? String(value) : format(value));
    } catch (error) {
      push(label, error instanceof Error ? error.message : String(error), true);
    } finally {
      if (opts.request) setBusy(null);
    }
  };

  const action = (label: string, fn: () => unknown, opts: { request?: boolean; raw?: boolean } = {}) => (
    <Button
      key={label}
      size="sm"
      variant={opts.request ? "secondary" : "outline"}
      disabled={Boolean(opts.request) && busy !== null}
      onClick={() => void run(label, fn, opts)}
    >
      {opts.request && <Globe />}
      {label}
    </Button>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <p className="shrink-0 text-sm text-muted-foreground">
        Teste das funções de <code>@/popmundo/utils</code>. Botões com <Globe className="inline size-3" /> fazem
        requisição ao servidor (pela fila do <code>timedFetch</code>).
      </p>
      <Tabs defaultValue="character" className="shrink-0">
        <TabsList className="h-auto w-full flex-wrap">
          <TabsTrigger value="character">Personagem</TabsTrigger>
          <TabsTrigger value="game">Jogo / servidor</TabsTrigger>
          <TabsTrigger value="notifications">Notificações</TabsTrigger>
          <TabsTrigger value="fetch">Fetch</TabsTrigger>
          <TabsTrigger value="render">Render</TabsTrigger>
          <TabsTrigger value="dom">DOM</TabsTrigger>
          <TabsTrigger value="misc">Misc</TabsTrigger>
        </TabsList>

        <TabsContent value="character" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Lido da página atual. Nome e foto só existem em páginas de personagem.
          </p>
          <div className="flex flex-wrap gap-2">
            {action("getMyID()", () => getMyID())}
            {action("getMyName()", () => getMyName())}
            {action("getCharacterPictureURL()", () => {
              const url = getCharacterPictureURL();
              setPictureUrl(url);
              return url;
            })}
            {action("parseCharacterGame()", () => parseCharacterGame())}
          </div>
          {pictureUrl && <img src={pictureUrl} alt="Foto do personagem" className="h-24 rounded-md border" />}
        </TabsContent>

        <TabsContent value="game" className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {action("getServerHost()", () => getServerHost())}
            {action(`getServerLink("${CHARACTER_PATH}")`, () => getServerLink(CHARACTER_PATH))}
            {action("getGameCode()", () => getGameCode())}
            {action("isGreatHeist()", () => isGreatHeist())}
            {action("getSkin()", () => getSkin())}
            {action("getPopupTheme()", () => getPopupTheme())}
          </div>
          <div className="flex flex-wrap gap-2">
            {action("parseGameLanguage() (página atual)", () => parseGameLanguage())}
            {action("getCachedGameLanguage()", () => getCachedGameLanguage())}
            {action("getGameLanguage()", () => getGameLanguage(), { request: true })}
          </div>
          <p className="text-xs text-muted-foreground">
            <code>getGameLanguage()</code> só faz requisição se o idioma não estiver no cache da sessão.
          </p>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            As notificações vão para a barra do próprio jogo, atrás deste dialog: feche-o para ver. Sem a barra na
            página, <code>notify*</code> cai num <code>alert()</code>.
          </p>
          <div className="flex flex-wrap gap-2">
            {action("notifySuccess()", () => Boolean(notifySuccess("ppm-utils: notificação de sucesso")))}
            {action("notifyError()", () => Boolean(notifyError("ppm-utils: alerta de erro")))}
            {action("notifyNormal()", () => Boolean(notifyNormal("ppm-utils: notificação normal")))}
          </div>
          <div className="flex flex-wrap gap-2">
            {action("getNotificationsText()", () => getNotificationsText())}
            {action('getNotificationsText("error")', () => getNotificationsText("error"))}
            {action("areNotificationsLoading()", () => areNotificationsLoading())}
            {action("hideAllNotifications()", () => hideAllNotifications())}
            {action("clearNotifications()", () => clearNotifications())}
            {action("fetchPageNotification() (POST)", () => fetchPageNotification(), { request: true })}
          </div>
        </TabsContent>

        <TabsContent value="fetch" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Busca a página do seu personagem e lê o nome e o jogo do Document retornado. Na segunda vez, vem do cache.
          </p>
          <div className="flex flex-wrap gap-2">
            {action(
              "fetchDocument(página do personagem)",
              async () => {
                const start = performance.now();
                const doc = await fetchDocument(getServerLink(CHARACTER_PATH));
                return {
                  ms: Math.round(performance.now() - start),
                  title: doc.title,
                  name: getMyName(doc),
                  game: parseCharacterGame(doc),
                  cacheSize: timedFetch.cacheSize,
                };
              },
              { request: true },
            )}
            {action(
              "Fila: 2 requisições sem cache",
              async () => {
                const start = performance.now();
                const at = () => Math.round(performance.now() - start);
                const url = getServerLink(CHARACTER_PATH);
                const times = await Promise.all([
                  timedFetch.fetch(url, {}, false).then(at),
                  timedFetch.fetch(url, {}, false).then(at),
                ]);
                return { delay: timedFetch.delay, terminouEmMs: times };
              },
              { request: true },
            )}
            {action("timedFetch.clearCache()", () => {
              timedFetch.clearCache();
              return { cacheSize: timedFetch.cacheSize };
            })}
          </div>
        </TabsContent>

        <TabsContent value="render" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Troca os scripts de barras e estrelas do jogo por HTML. O CSS do jogo não entra no app, então o resultado
            aparece como texto aqui; use "Inserir na página" para ver com o visual do jogo.
          </p>
          <pre className="overflow-x-auto rounded-md bg-muted p-2 text-xs">{SAMPLE_HTML}</pre>
          <div className="flex flex-wrap gap-2">
            {action("renderGameScripts(exemplo)", () => renderGameScripts(SAMPLE_HTML), { raw: true })}
            {action("Inserir na página", () => {
              const target = qs("#ppm-content") ?? document.body;
              qs(`#${RENDER_DEMO_ID}`)?.remove();
              const wrapper = document.createElement("div");
              wrapper.id = RENDER_DEMO_ID;
              wrapper.className = "box";
              wrapper.innerHTML = renderGameScripts(SAMPLE_HTML);
              target.prepend(wrapper);
              return `Inserido no topo de ${target.id ? `#${target.id}` : "body"}. Feche o dialog para ver.`;
            })}
            {action("Remover da página", () => {
              const node = qs(`#${RENDER_DEMO_ID}`);
              node?.remove();
              return Boolean(node);
            })}
          </div>
        </TabsContent>

        <TabsContent value="dom" className="space-y-3">
          <div className="grid gap-1.5">
            <Label htmlFor="ppm-utils-selector">Seletor CSS (na página do jogo)</Label>
            <Input
              id="ppm-utils-selector"
              value={selector}
              onChange={(event) => setSelector(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {action("qs() + prettyPrint", () => prettyPrint(selector, qs(selector)), { raw: true })}
            {action("qsa() + prettyPrint", () => prettyPrint(selector, qsa(selector)), { raw: true })}
            {action("qsText()", () => qsText(selector))}
            {action("exists()", () => exists(selector))}
          </div>
        </TabsContent>

        <TabsContent value="misc" className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {action("sleep(1000)", async () => {
              const start = performance.now();
              await sleep(1000);
              return `${Math.round(performance.now() - start)} ms`;
            })}
            {action('cycle("ABC") × 7', () => {
              const it = cycle("ABC");
              return Array.from({ length: 7 }, () => it.next().value).join(" ");
            })}
            {action("shuffle([1..10])", () => shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).join(", "))}
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex min-h-40 flex-1 flex-col gap-2 border-t pt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">
            Saída {busy && <Badge variant="secondary">rodando {busy}…</Badge>}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setOutput([])} disabled={output.length === 0}>
            Limpar
          </Button>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-md bg-muted p-2 font-mono text-xs">
          {output.length === 0 && <p className="text-muted-foreground">Clique em um botão para ver o resultado.</p>}
          {output.map((entry) => (
            <div key={entry.id}>
              <div className={entry.error ? "text-destructive" : "text-muted-foreground"}>› {entry.label}</div>
              <pre className="break-all whitespace-pre-wrap">{entry.value}</pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
