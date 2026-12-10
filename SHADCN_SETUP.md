# shadcn/ui neste template

- `userscript/components.json`: config do shadcn (estilo new-york, sem prefixo).
- Adicionar componente: `cd userscript && npx shadcn@latest add <componente>`.
- `src/globals.css` define o tema em `:host`, pois o app vive num shadow root.
- Componentes com portal (Dialog, Popover, Select, DropdownMenu, Tooltip, Sheet...): passe `container={usePortalContainer()}` no `Portal`. O container é o `#app` (dentro do shadow root), que tem a fonte, a cor e a classe `dark` do tema.
- O CLI do shadcn pode gerar imports de `radix-ui` e `cn`. Troque por `@radix-ui/react-<componente>` e `cn` de `@/lib/utils`, como nos outros componentes.
- Componentes com foco automático (Dialog, Sheet, AlertDialog): veja o `onOpenAutoFocus` em `src/components/ui/dialog.tsx`. Dentro de shadow DOM, o foco automático do Radix percorre todos os elementos focáveis.

```tsx
import { usePortalContainer } from "@/lib/shadow-root";

function DialogPortal(props: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  const container = usePortalContainer();
  return <DialogPrimitive.Portal container={container} {...props} />;
}
```
