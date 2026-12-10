/**
 * Os módulos do Popmundo Utils, na ordem em que aparecem na página inicial do painel.
 * Cada módulo tem uma rota (`path`) em `src/router/routes.tsx`.
 */

import type { LucideIcon } from "lucide-react";
import { Building2, Heart, ListMusic, Newspaper, Plane, Wrench } from "lucide-react";

export interface ModuleInfo {
  id: string;
  /** Grupo mostrado antes do nome (Banda, Cia, Char). */
  group: "Banda" | "Cia" | "Char";
  title: string;
  description: string;
  icon: LucideIcon;
  path: string;
  /** Já convertido da v1. Os demais mostram uma página "em conversão". */
  ready: boolean;
  /** Fase do plano de conversão (docs/plano-conversao.md). */
  phase: number;
}

export const MODULES: ModuleInfo[] = [
  {
    id: "manutencao_banda",
    group: "Banda",
    title: "Manutenção da banda",
    description: "Conserta equipamento e transporte e paga a equipe.",
    icon: Wrench,
    path: "/banda/manutencao",
    ready: false,
    phase: 1,
  },
  {
    id: "companhia",
    group: "Cia",
    title: "Manutenção da companhia",
    description: "Repara todos os locais de cada companhia.",
    icon: Building2,
    path: "/companhia",
    ready: false,
    phase: 1,
  },
  {
    id: "capturador_shows",
    group: "Banda",
    title: "Capturador de shows",
    description: "Coleta os detalhes dos shows da banda e exporta CSV.",
    icon: ListMusic,
    path: "/banda/shows",
    ready: false,
    phase: 2,
  },
  {
    id: "char_controle_blog",
    group: "Char",
    title: "Controle do blog",
    description: "Seguidores, blogs seguidos e indicadores nos comentários.",
    icon: Newspaper,
    path: "/blog",
    ready: false,
    phase: 3,
  },
  {
    id: "assistente_viagem",
    group: "Char",
    title: "Assistente de viagem",
    description: "Viaja por jato VIP, voo padrão ou outros veículos.",
    icon: Plane,
    path: "/viagem",
    ready: false,
    phase: 4,
  },
  {
    id: "char_interacao",
    group: "Char",
    title: "Interação",
    description: "Conta prioridades dos relacionamentos e automatiza as interações.",
    icon: Heart,
    path: "/interacao",
    ready: false,
    phase: 5,
  },
];

export function findModule(id: string): ModuleInfo | undefined {
  return MODULES.find((module) => module.id === id);
}
