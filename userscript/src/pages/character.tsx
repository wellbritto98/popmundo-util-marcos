import { RefreshCw } from "lucide-react";
import { useLoaderData, useRevalidator } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchDocument,
  getCharacterPictureURL,
  getMyID,
  getMyName,
  getServerLink,
  parseCharacterGame,
  timedFetch,
} from "@/popmundo/utils";

const CHARACTER_URL = () => getServerLink("/World/Popmundo.aspx/Character");

/**
 * Busca a página do próprio personagem e extrai os dados. Roda ao entrar na rota.
 * Usa o cache do `timedFetch`: voltar para esta página não faz outra requisição.
 */
export async function characterLoader() {
  const doc = await fetchDocument(CHARACTER_URL());
  return {
    id: getMyID(doc),
    name: getMyName(doc),
    pictureUrl: getCharacterPictureURL(doc),
    game: parseCharacterGame(doc),
    loadedAt: new Date().toLocaleTimeString(),
  };
}

export function CharacterPage() {
  const data = useLoaderData<typeof characterLoader>();
  const revalidator = useRevalidator();

  const reload = () => {
    // Sem limpar o cache, o loader devolveria a mesma resposta.
    timedFetch.clearCache(CHARACTER_URL());
    void revalidator.revalidate();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        {data.pictureUrl && <img src={data.pictureUrl} alt="" className="size-20 rounded-md border object-cover" />}
        <div className="space-y-1">
          <p className="text-lg font-semibold">{data.name || "(sem nome)"}</p>
          <p className="text-sm text-muted-foreground">ID {data.id || "?"}</p>
          {data.game && <Badge variant="secondary">{data.game === "ppm" ? "Popmundo" : "The Great Heist"}</Badge>}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" onClick={reload} disabled={revalidator.state === "loading"}>
          <RefreshCw className={revalidator.state === "loading" ? "animate-spin" : undefined} />
          Recarregar
        </Button>
        <span className="text-xs text-muted-foreground">Carregado às {data.loadedAt}</span>
      </div>
    </div>
  );
}
