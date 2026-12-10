import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { scopedId } from "@/script";

/**
 * Painel flutuante não modal: fica num canto da página e não bloqueia o jogo, que continua
 * clicável com o painel aberto (diferente do Dialog, que escurece a página e trava o scroll).
 *
 * Aberto/fechado fica no `sessionStorage`, porque o Popmundo recarrega a página a cada clique:
 * sem isso, o painel fecharia a cada navegação no jogo.
 */

const OPEN_KEY = scopedId("painel-aberto");

interface PanelContextValue {
  open: boolean;
  setOpen(open: boolean): void;
  close(): void;
}

const PanelContext = createContext<PanelContextValue | null>(null);

function readOpen(): boolean {
  try {
    return sessionStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function PanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(readOpen);
  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    try {
      sessionStorage.setItem(OPEN_KEY, next ? "1" : "0");
    } catch {
      // Sem sessionStorage o painel só não reabre sozinho depois do recarregamento.
    }
  }, []);
  const value = useMemo(() => ({ open, setOpen, close: () => setOpen(false) }), [open, setOpen]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

export function usePanel(): PanelContextValue {
  const value = useContext(PanelContext);
  if (!value) throw new Error("usePanel fora do PanelProvider");
  return value;
}

/** A caixa do painel. O conteúdo (o roteador) só é montado com o painel aberto. */
export function FloatingPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-label="Popmundo Utils"
      className={cn(
        "fixed bottom-4 left-4 z-[2147483647] flex flex-col overflow-hidden rounded-xl border bg-background text-foreground shadow-2xl",
        "h-[min(640px,calc(100vh-32px))] w-[min(440px,calc(100vw-32px))]",
        className,
      )}
    >
      {children}
    </section>
  );
}
