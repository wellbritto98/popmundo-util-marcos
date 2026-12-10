import { LoaderCircle, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { followBack, refreshBlogRelations, unfollow, useBlogAction } from "@/popmundo/blog/actions";
import { closeBlogPopup, useBlogPopup } from "@/popmundo/blog/popup";
import { blogPath, followsMe, iFollow, useBlogRelations } from "@/popmundo/blog/relations";

const WIDTH = 280;

function yesNo(value: boolean | null): string {
  return value === null ? "?" : value ? "Sim" : "Não";
}

/**
 * Popup de ação de um indicador de comentário do blog. Fica no shadow root (com o tema do app),
 * posicionado ao lado do indicador clicado, que está na página do jogo.
 */
export function BlogPopup() {
  const target = useBlogPopup();
  const relations = useBlogRelations();
  const action = useBlogAction();
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useLayoutEffect(() => {
    if (!target) return;
    const place = () => {
      const rect = target.anchor.getBoundingClientRect();
      const height = ref.current?.offsetHeight ?? 160;
      const below = rect.bottom + 6 + height < window.innerHeight;
      setPosition({
        top: below ? rect.bottom + 6 : Math.max(8, rect.top - 6 - height),
        left: Math.min(Math.max(8, rect.left), window.innerWidth - WIDTH - 8),
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeBlogPopup();
    // Dentro do shadow root o alvo visto pelo documento é o host: use o caminho do evento.
    const onPointer = (event: PointerEvent) => {
      const path = event.composedPath();
      if (ref.current && !path.includes(ref.current) && !path.includes(target.anchor)) closeBlogPopup();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [target]);

  if (!target) return null;
  const follows = followsMe(relations, target.id);
  const followed = iFollow(relations, target.id);
  const busy = action.busy !== null;
  const busyHere = action.busy?.id === target.id || action.busy?.kind === "refresh";

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Blog de ${target.name}`}
      className="fixed z-[2147483647] space-y-3 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-xl"
      style={{ top: `${position.top}px`, left: `${position.left}px`, width: `${WIDTH}px` }}
    >
      <div className="flex items-start gap-2">
        <a className="flex-1 truncate font-medium hover:underline" href={blogPath(target.id)}>
          {target.name}
        </a>
        <button type="button" className="text-muted-foreground hover:text-foreground" onClick={closeBlogPopup} aria-label="Fechar">
          <X className="size-4" />
        </button>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Segue o seu blog</dt>
        <dd>{yesNo(follows)}</dd>
        <dt className="text-muted-foreground">Você segue o blog</dt>
        <dd>{yesNo(followed)}</dd>
      </dl>
      {action.message && busyHere === false && action.message.kind === "error" && (
        <p className="text-xs text-destructive">{action.message.text}</p>
      )}
      <div className="flex justify-end gap-2">
        {relations === null ? (
          <Button size="sm" disabled={busy} onClick={() => void refreshBlogRelations()}>
            {busyHere && <LoaderCircle className="animate-spin" />} Carregar listas
          </Button>
        ) : followed ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void unfollow(target.id, target.name)}>
            {busyHere && <LoaderCircle className="animate-spin" />} Remover dos favoritos
          </Button>
        ) : (
          <Button size="sm" disabled={busy} onClick={() => void followBack(target.id, target.name)}>
            {busyHere && <LoaderCircle className="animate-spin" />} {follows ? "Seguir de volta" : "Seguir blog"}
          </Button>
        )}
      </div>
    </div>
  );
}
