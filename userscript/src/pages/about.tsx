import { Separator } from "@/components/ui/separator";
import { SCRIPT_VERSION } from "@/script";

export function AboutPage() {
  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-1">
        <p className="font-medium">Popmundo Utils {SCRIPT_VERSION}</p>
        <p className="text-muted-foreground">Painel unificado de utilidades para o Popmundo.</p>
      </div>
      <Separator />
      <div className="space-y-1">
        <p>Criado por Arcilio.</p>
        <p className="text-muted-foreground">
          Versão 2 reescrita com React e shadcn/ui a partir do template react-userscripts-shadcn. Funções auxiliares
          adaptadas do Popmundo-Utils, de ilpersi (GPL-3.0).
        </p>
      </div>
      <Separator />
      <div className="space-y-1">
        <p className="font-medium">Vindo da versão 1?</p>
        <p className="text-muted-foreground">
          Enquanto a conversão não termina, mantenha a versão 1 instalada para os módulos marcados "Em conversão". Quando
          um módulo fica pronto, a versão 2 importa o que a versão 1 salvou para ele (shows capturados, prioridades da
          interação, aba do blog). Com todos prontos, remova a versão 1 no gerenciador.
        </p>
      </div>
    </div>
  );
}
