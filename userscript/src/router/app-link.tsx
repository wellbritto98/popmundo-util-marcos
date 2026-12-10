import type { ComponentProps, MouseEvent } from "react";
import { Slot } from "@radix-ui/react-slot";
import { useNavigate, type To } from "react-router";

type AppLinkProps = Omit<ComponentProps<"button">, "type"> & {
  /** Destino: um caminho (`"/personagem"`) ou um passo no histórico (`-1` = voltar). */
  to: To | number;
  /** Substitui a entrada atual do histórico em vez de empilhar uma nova. */
  replace?: boolean;
  /** Repassa o clique para o filho (ex.: um `<Button>` do shadcn), como o `asChild` do Radix. */
  asChild?: boolean;
};

/**
 * Link de navegação do roteador em memória. Use no lugar do `<Link>` do React Router.
 *
 * O `<Link>` gera `<a href="/caminho">`. Num userscript esse href aponta para o site
 * (ex.: `popmundo.com/caminho`): Ctrl+clique, botão do meio ou "abrir em nova aba" abrem
 * uma página quebrada. Este componente é um `<button>`, sem href, e só navega no app.
 *
 * @example
 * <AppLink to="/personagem">Meu personagem</AppLink>
 * <AppLink to="/utils" asChild><Button>Teste das utils</Button></AppLink>
 */
export function AppLink({ to, replace, asChild, onClick, ...props }: AppLinkProps) {
  const navigate = useNavigate();
  const Comp = asChild ? Slot : "button";

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (typeof to === "number") void navigate(to);
    else void navigate(to, { replace });
  };

  return <Comp type={asChild ? undefined : "button"} onClick={handleClick} {...props} />;
}
