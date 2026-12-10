/**
 * Nomes das chaves de storage dos módulos, num lugar só. Todas passam por `storageKey()`,
 * então já levam o prefixo do script.
 *
 * Os dados ficam no escopo global, não por servidor: `74.popmundo.com`, `91.popmundo.com` etc.
 * são endereços do mesmo jogo, e o jogador pode cair em outro a cada login (a confirmar).
 * O que é de um personagem leva o id dele na chave.
 */

import { storageKey } from "@/lib/storage";

/** Prioridade de interação de um personagem da lista de Relacionamentos. */
export type InteractionPriority = "friendly" | "romance" | "skip";

/** Show capturado. Mesmos campos da v1, para a importação e o CSV continuarem iguais. */
export interface CapturedShow {
  local: string;
  cidade: string;
  horario: string;
  publico: string;
  lucros_artista: string;
  equipamento_palco: string;
  exposicao_midia: string;
  preco_ingresso: string;
  musicas_tocadas: string;
  nota_show: string;
  resenha_setlist: string;
  avaliacao_integrantes: string;
  url: string;
}

export const KEYS = {
  /** `CapturedShow[]`. Únicos pelo caminho da URL (o host muda entre logins). */
  shows: () => storageKey("shows"),
  /** `Record<idDoAlvo, InteractionPriority>` de um personagem meu. */
  interactionPriorities: (myCharId: number) => storageKey(`interacao:prioridades:${myCharId}`),
  /** Aba ativa do Controle do Blog. */
  blogTab: () => storageKey("blog:aba"),
  /**
   * Marca que um tipo de dado da v1 já foi importado deste servidor. Por servidor porque a
   * v1 guardava a cópia no `localStorage`, que é de cada endereço.
   */
  legacyImport: (kind: string) => storageKey(`importacao-v1:${kind}`, "server"),
};
