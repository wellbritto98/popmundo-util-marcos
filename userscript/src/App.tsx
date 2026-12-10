import { RouterProvider } from "react-router/dom";
import { BlogPopup } from "@/components/blog-popup";
import { FloatingPanel, PanelProvider, usePanel } from "@/components/floating-panel";
import { runFraction, RunStatusIcon } from "@/components/run-status";
import { useRun } from "@/lib/run";
import { getAppRouter } from "@/router/router";

/** Só monta com o painel aberto: é aí que o roteador é criado (veja `getAppRouter`). */
function AppRouter() {
  return <RouterProvider router={getAppRouter()} />;
}

/** Botão no canto da página que abre o painel. Mostra a execução em andamento, se houver. */
function Launcher() {
  const { setOpen } = usePanel();
  const run = useRun();
  const fraction = run ? runFraction(run) : null;

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="fixed bottom-4 left-4 z-[2147483647] flex items-center gap-2 rounded-full border bg-background px-3 py-2 text-sm font-semibold text-foreground shadow-lg transition-colors hover:bg-accent"
    >
      {run ? (
        <RunStatusIcon run={run} className="size-4" />
      ) : (
        <span className="size-2.5 rounded-full bg-violet-400" aria-hidden />
      )}
      Popmundo Utils
      {run?.status === "running" && fraction !== null && (
        <span className="text-xs font-normal tabular-nums text-muted-foreground">{Math.round(fraction * 100)}%</span>
      )}
    </button>
  );
}

function Panel() {
  const { open } = usePanel();
  if (!open) return <Launcher />;
  return (
    <FloatingPanel>
      <AppRouter />
    </FloatingPanel>
  );
}

function App() {
  return (
    <PanelProvider>
      <Panel />
      {/* Popup dos indicadores de comentário do blog: existe com o painel aberto ou fechado. */}
      <BlogPopup />
    </PanelProvider>
  );
}

export default App;
