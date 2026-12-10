# Popmundo Utils

Userscript para o Popmundo (Tampermonkey, Violentmonkey, ScriptCat): um painel flutuante com utilidades para banda, companhia e personagem.

| Módulo | O que faz |
| --- | --- |
| Banda - Manutenção da banda | Conserta equipamento e transporte e paga a equipe |
| Cia - Manutenção da companhia | Repara todos os locais de cada companhia |
| Banda - Capturador de shows | Coleta os detalhes dos shows da banda e exporta CSV |
| Char - Controle do blog | Seguidores, blogs seguidos e indicadores nos comentários |
| Char - Assistente de viagem | Viaja por jato VIP, voo padrão ou outros veículos |
| Char - Interação | Conta prioridades dos relacionamentos e automatiza as interações |

Criado por Arcilio.

## Versão 2 (em conversão)

A versão 2 reescreve o script da versão 1 (um arquivo único de mais de 6000 linhas) com React, Tailwind CSS e shadcn/ui, a partir do template [react-userscripts-shadcn](https://github.com/wellbritto98/react-userscripts-shadcn). A conversão vai módulo por módulo:

- `docs/plano-conversao.md`: decisões, mudanças de comportamento e ordem das fases.
- `docs/analise-v1.3.6.md`: o que cada módulo da versão 1 faz, com seletores, dados salvos, requisições e bugs conhecidos.

Prontos: a fundação (fase 0: painel, armazenamento, importação dos dados da versão 1, motor de execução e envio de formulários do jogo) as manutenções da banda e da companhia (fase 1) o capturador de shows (fase 2), o controle do blog (fase 3) e o assistente de viagem (fase 4). Os módulos ainda não convertidos aparecem no painel como "Em conversão"; até lá, continue usando a versão 1 para eles.

### Vindo da versão 1

As duas versões têm o mesmo nome, mas são scripts diferentes: ficam instaladas lado a lado. Enquanto a conversão não termina, mantenha a versão 1 para os módulos marcados "Em conversão". Quando um módulo fica pronto, a versão 2 importa o que a versão 1 salvou para ele (shows capturados, prioridades da interação, aba do blog). Com todos prontos, remova a versão 1.

## Como funciona

- **Painel:** o botão **Popmundo Utils** no canto inferior esquerdo abre o painel. Ele não bloqueia o jogo e continua aberto quando a página do jogo recarrega.
- **Requisições:** tudo que o script pede ao servidor passa por uma fila com intervalo mínimo entre os pedidos (o Popmundo desconecta quem pede demais), e só depois de um clique no painel.
- **Execuções longas:** uma tarefa iniciada (reparar companhias, capturar shows, interagir...) mostra o progresso no topo do painel e no botão. Se a página recarregar no meio (um clique no jogo), ela continua sozinha na mesma aba. O botão **Parar** interrompe a qualquer momento. Só roda uma tarefa por vez.
- **Dados:** ficam no armazenamento do gerenciador de userscripts.
- **Planejado** (lista de mudanças em revisão, em `docs/plano-conversao.md`): ações que gastam dinheiro pedem confirmação mostrando o valor.

## Desenvolvimento

```
cd userscript/
npm install
npm run dev
```

1. Com o `npm run dev` rodando, abra [http://localhost:5173/__vite-plugin-monkey.install.user.js](http://localhost:5173/__vite-plugin-monkey.install.user.js) e instale o script `server:Popmundo Utils`. Instale só uma vez: ele carrega o código do servidor Vite, com HMR.
2. **Libere o acesso do site ao localhost.** Chrome, Brave e Edge (versão 142 ou mais nova) bloqueiam um site público que tenta carregar algo de `127.0.0.1`. Sem essa permissão, o app não aparece:
   - Na aba do Popmundo, clique no ícone à esquerda do endereço → **Configurações do site**.
   - Em **Apps no dispositivo** (nome antigo: "Acesso ao localhost" / "Acesso à rede local"), escolha **Permitir**.
   - Ou abra `brave://settings/content` (ou `chrome://settings/content`) → **Configurações adicionais de conteúdo** → **Apps no dispositivo** e adicione `[*.]popmundo.com` em **Permitido**.
3. Dê F5 na página uma vez. Depois disso, salvar um arquivo atualiza a página sem F5.

Ao mudar o header (`match`, `grant` ou outro campo em `userscript/vite.config.ts`), reinicie o `npm run dev` e reinstale o script do passo 1.

### Não apareceu?

No DevTools (F12) → **Network**, procure `__vite-plugin-monkey.entry.js`:

| O que aparece | Causa | O que fazer |
| --- | --- | --- |
| Não aparece | Script não instalado, desativado ou `match` errado | Confira o script no gerenciador e o `match` |
| "Provisional headers are shown", sem resposta | Navegador bloqueou o localhost | Passo 2 acima |
| `(failed)` / `net::ERR_CONNECTION_REFUSED` | `npm run dev` parado | Rode `npm run dev` |
| `200` | Carregou | Veja o erro na aba **Console** |

### Build

```
npm run build
```

Gera `userscript/dist/popmundo-utils.user.js`, minificado, pronto para instalar. O Greasy Fork não aceita código minificado; para publicar lá, use `npm run build:greasyfork`.

### Testar sem o jogo

O build roda numa página HTML que imita o Popmundo, servida em localhost. Como o script usa `GM_getValue`/`GM_setValue`, a página precisa definir esses quatro antes de carregar o script (`GM_getValue`, `GM_setValue`, `GM_deleteValue`, `GM_listValues`, guardando no `localStorage`). Páginas reais do jogo salvas para teste vão em `paginas-jogo/`, que fica fora do git: elas têm nomes e ids de personagens. Detalhes no `CLAUDE.md`.

### Estrutura

- `userscript/src/popmundo/modules.ts`: os módulos e as rotas do painel.
- `userscript/src/popmundo/utils/`: funções para o Popmundo (consultas ao DOM, fila de requisições, envio de formulários do jogo, notificações), em parte adaptadas do [Popmundo-Utils](https://github.com/ilpersi/Popmundo-Utils), de ilpersi (GPL-3.0).
- `userscript/src/lib/run.ts`: motor de execução das tarefas longas.
- `userscript/src/lib/storage.ts`: dados salvos no gerenciador.
- `CLAUDE.md`: regras do projeto (isolamento em Shadow DOM, sandbox, requisições, limites do ambiente).

O app roda num shadow root (CSS isolado da página), e as páginas do painel usam o React Router em memória: a URL e o histórico do jogo não mudam. Veja também `SHADCN_SETUP.md` para adicionar componentes do shadcn.
