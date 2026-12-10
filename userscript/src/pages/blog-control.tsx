import { LoaderCircle, Minus, Plus, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePersistedState } from "@/lib/storage";
import { followBack, refreshBlogRelations, unfollow, useBlogAction } from "@/popmundo/blog/actions";
import {
  type BlogPerson,
  blogPath,
  iFollow,
  mutualCount,
  normalizeName,
  notFollowingBack,
  useBlogRelations,
} from "@/popmundo/blog/relations";
import { KEYS } from "@/popmundo/keys";

type BlogTab = "followers" | "oneway";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border p-2 text-center">
      <div className="text-lg font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

export function BlogControlPage() {
  const relations = useBlogRelations();
  const action = useBlogAction();
  const [tab, setTab] = usePersistedState<BlogTab>(KEYS.blogTab(), "followers");
  const [search, setSearch] = useState("");
  const busy = action.busy !== null;

  const people: BlogPerson[] = useMemo(() => {
    if (!relations) return [];
    const list = tab === "oneway" ? notFollowingBack(relations) : relations.followers;
    const query = normalizeName(search);
    return list
      .filter((person) => !query || normalizeName(person.name).includes(query))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }, [relations, tab, search]);

  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-muted-foreground">
          {relations
            ? `Listas carregadas às ${new Date(relations.loadedAt).toLocaleTimeString()}.`
            : "Carregue as listas de seguidores e de blogs seguidos do personagem atual."}
        </p>
        <Button size="sm" variant={relations ? "outline" : "default"} disabled={busy} onClick={() => void refreshBlogRelations()}>
          {action.busy?.kind === "refresh" ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
          {relations ? "Atualizar" : "Carregar"}
        </Button>
      </div>

      {action.message && (
        <p className={action.message.kind === "error" ? "text-destructive" : "text-muted-foreground"}>{action.message.text}</p>
      )}

      {relations && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Seguidores" value={relations.followers.length} />
            <Stat label="Mútuos" value={mutualCount(relations)} />
            <Stat label="Não seguem de volta" value={notFollowingBack(relations).length} />
          </div>

          <Tabs value={tab} onValueChange={(value) => setTab(value as BlogTab)}>
            <TabsList>
              <TabsTrigger value="followers">Todos os seguidores</TabsTrigger>
              <TabsTrigger value="oneway">Não seguem de volta</TabsTrigger>
            </TabsList>
          </Tabs>

          <Input placeholder="Buscar por nome" value={search} onChange={(event) => setSearch(event.target.value)} />

          {people.length === 0 ? (
            <p className="text-muted-foreground">
              {search
                ? "Ninguém com esse nome."
                : tab === "oneway"
                  ? "Todos os blogs que você segue seguem o seu de volta."
                  : "Ninguém segue o seu blog."}
            </p>
          ) : (
            <ul className="divide-y rounded-md border">
              {people.map((person) => {
                const followed = tab === "oneway" || iFollow(relations, person.id) === true;
                const rowBusy = action.busy?.id === person.id;
                return (
                  <li key={person.id} className="flex items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <a className="block truncate font-medium hover:underline" href={blogPath(person.id)}>
                        {person.name}
                      </a>
                      <span className="block text-xs text-muted-foreground">
                        {tab === "oneway"
                          ? "Você segue · não segue você"
                          : followed
                            ? "Segue você · você segue"
                            : "Segue você · você não segue"}
                      </span>
                    </span>
                    {followed ? (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void unfollow(person.id, person.name)}>
                        {rowBusy ? <LoaderCircle className="animate-spin" /> : <Minus />} Remover
                      </Button>
                    ) : (
                      <Button size="sm" disabled={busy} onClick={() => void followBack(person.id, person.name)}>
                        {rowBusy ? <LoaderCircle className="animate-spin" /> : <Plus />} Seguir de volta
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
