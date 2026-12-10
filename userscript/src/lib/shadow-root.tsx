import { createContext, useContext, type ReactNode } from "react";

interface ShadowRootContextValue {
  shadowRoot: ShadowRoot;
  portalContainer: HTMLElement;
}

const ShadowRootContext = createContext<ShadowRootContextValue | null>(null);

export function ShadowRootProvider({
  shadowRoot,
  portalContainer,
  children,
}: ShadowRootContextValue & { children: ReactNode }) {
  return <ShadowRootContext.Provider value={{ shadowRoot, portalContainer }}>{children}</ShadowRootContext.Provider>;
}

function useShadowRootContext(): ShadowRootContextValue {
  const value = useContext(ShadowRootContext);
  if (!value) {
    throw new Error("useShadowRoot/usePortalContainer precisam estar dentro de <ShadowRootProvider>");
  }
  return value;
}

/** Shadow root onde o app foi montado. */
export function useShadowRoot(): ShadowRoot {
  return useShadowRootContext().shadowRoot;
}

/**
 * Elemento `#app` dentro do shadow root. Use como `container` dos portais do
 * Radix/shadcn (Dialog, Popover, Select, DropdownMenu, Tooltip...).
 *
 * Sem isso o portal vai para o `document.body`, fica fora do shadow root e perde
 * o CSS do Tailwind. O `#app`, e não o shadow root, porque é nele que estão a
 * fonte e a cor do tema (`text-foreground font-sans`) e a classe `dark`: um
 * portal direto no shadow root herdaria do host, que tem `all: initial`.
 *
 * @example
 * const container = usePortalContainer();
 * <DialogPrimitive.Portal container={container}>...</DialogPrimitive.Portal>
 */
export function usePortalContainer(): HTMLElement {
  return useShadowRootContext().portalContainer;
}
