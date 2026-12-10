import { Download, ListRestart, LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { RunLog } from "@/components/run-log";
import { StartRunButton } from "@/components/start-run-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePortalContainer } from "@/lib/shadow-root";
import { usePersistedState } from "@/lib/storage";
import { findMyArtistId } from "@/popmundo/band/artist";
import { type CapturedShow, KEYS } from "@/popmundo/keys";
import { type ShowListItem, parseShowList } from "@/popmundo/shows/parse";
import { SHOW_CAPTURE_ID, type ShowCaptureState, showCaptureTask } from "@/popmundo/shows/capture-task";
import { clearShows, downloadFile, showsToCsv } from "@/popmundo/shows/store";
import { gamePageUrl, loadPage } from "@/popmundo/utils";

type ListKind = "past" | "upcoming";

const LIST_PATH: Record<ListKind, string> = {
  past: "PastPerformances",
  upcoming: "UpcomingPerformances",
};

const selectClass =
  "h-9 w-full rounded-md border bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

function ShowSelect({
  label,
  list,
  value,
  onChange,
}: {
  label: string;
  list: ShowListItem[];
  value: number;
  onChange(index: number): void;
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <select className={selectClass} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {list.map((item, index) => (
          <option key={item.url} value={index}>
            {item.date} · {item.city}
          </option>
        ))}
      </select>
    </div>
  );
}

function SavedShows() {
  const [shows] = usePersistedState<CapturedShow[]>(KEYS.shows(), []);
  const container = usePortalContainer();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const exportCsv = () => {
    const date = new Date().toISOString().slice(0, 10);
    downloadFile(`shows_popmundo_${date}.csv`, showsToCsv(shows), "text/csv;charset=utf-8", container);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
      <span className="flex-1 font-medium">
        {shows.length} show{shows.length === 1 ? "" : "s"} salvo{shows.length === 1 ? "" : "s"}
      </span>
      <Button size="sm" variant="outline" disabled={!shows.length} onClick={exportCsv}>
        <Download /> Exportar CSV
      </Button>
      <Button size="sm" variant="ghost" disabled={!shows.length} onClick={() => setConfirmOpen(true)}>
        <Trash2 /> Limpar
      </Button>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apagar os shows salvos?</DialogTitle>
            <DialogDescription>
              Os {shows.length} shows capturados serão apagados deste script. Não dá para desfazer; exporte o CSV antes
              se quiser guardar.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancelar</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                clearShows();
                setConfirmOpen(false);
              }}
            >
              Apagar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ShowCapturePage() {
  const [kind, setKind] = useState<ListKind>("past");
  const [artistId, setArtistId] = useState<number | null>(null);
  const [list, setList] = useState<ShowListItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [direction, setDirection] = useState<"previous" | "next">("previous");
  const [quantity, setQuantity] = useState(20);

  // Só com clique: busca a banda (uma vez) e a lista escolhida.
  const loadList = async (which: ListKind) => {
    setLoading(true);
    setError("");
    try {
      const id = artistId ?? (await findMyArtistId());
      if (id === null) throw new Error("Este personagem não tem banda.");
      setArtistId(id);
      const page = await loadPage(gamePageUrl(`/World/Popmundo.aspx/Artist/${LIST_PATH[which]}/${id}`));
      const items = parseShowList(page.doc, page.url);
      setList(items);
      setKind(which);
      setStart(0);
      setEnd(Math.max(0, items.length - 1));
      setDirection(which === "past" ? "previous" : "next");
      if (!items.length) setError("Nenhum show nessa lista.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const from = Math.min(start, end);
  const to = Math.max(start, end);
  const rangeState: ShowCaptureState | null = list?.length
    ? { mode: "list", urls: list.slice(from, to + 1).map((item) => item.url), index: 0, captured: 0, added: 0 }
    : null;
  const limit = Math.min(200, Math.max(1, Math.floor(quantity) || 1));
  const walkState: ShowCaptureState | null = list?.length
    ? { mode: "walk", nextUrl: list[start].url, direction, limit, captured: 0, added: 0 }
    : null;

  return (
    <div className="space-y-4 text-sm">
      <SavedShows />

      <div className="space-y-2">
        <p className="text-muted-foreground">
          Carregue a lista de shows da banda do personagem atual e escolha o que capturar. Os detalhes de cada show são
          buscados em segundo plano.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={kind === "past" && list ? "default" : "outline"} disabled={loading} onClick={() => void loadList("past")}>
            {loading && kind === "past" ? <LoaderCircle className="animate-spin" /> : <ListRestart />} Shows passados
          </Button>
          <Button
            size="sm"
            variant={kind === "upcoming" && list ? "default" : "outline"}
            disabled={loading}
            onClick={() => void loadList("upcoming")}
          >
            {loading && kind === "upcoming" ? <LoaderCircle className="animate-spin" /> : <ListRestart />} Próximos shows
          </Button>
        </div>
        {error && <p className="text-destructive">{error}</p>}
      </div>

      {list && list.length > 0 && (
        <Tabs defaultValue="range" className="gap-3">
          <TabsList>
            <TabsTrigger value="range">Por intervalo</TabsTrigger>
            <TabsTrigger value="walk">Seguindo os links</TabsTrigger>
          </TabsList>

          <TabsContent value="range" className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ShowSelect label="De" list={list} value={start} onChange={setStart} />
              <ShowSelect label="Até" list={list} value={end} onChange={setEnd} />
            </div>
            {rangeState && (
              <StartRunButton definition={showCaptureTask} initialState={rangeState}>
                Capturar {to - from + 1} show{to === from ? "" : "s"}
              </StartRunButton>
            )}
          </TabsContent>

          <TabsContent value="walk" className="space-y-3">
            <p className="text-muted-foreground">
              Começa num show e segue os links « ou » da página de detalhes, inclusive além do que a lista mostra.
            </p>
            <ShowSelect label="Começar em" list={list} value={start} onChange={setStart} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Direção</Label>
                <select
                  className={selectClass}
                  value={direction}
                  onChange={(event) => setDirection(event.target.value as "previous" | "next")}
                >
                  <option value="previous">Anteriores (mais antigos)</option>
                  <option value="next">Seguintes (mais novos)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Quantidade (até 200)</Label>
                <Input
                  type="number"
                  min={1}
                  max={200}
                  value={quantity}
                  onChange={(event) => setQuantity(Number(event.target.value))}
                />
              </div>
            </div>
            {walkState && (
              <StartRunButton definition={showCaptureTask} initialState={walkState}>
                Capturar até {limit} show{limit === 1 ? "" : "s"}
              </StartRunButton>
            )}
          </TabsContent>
        </Tabs>
      )}

      <RunLog moduleId={SHOW_CAPTURE_ID} />
    </div>
  );
}
