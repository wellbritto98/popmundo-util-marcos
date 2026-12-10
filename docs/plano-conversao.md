# Plano de conversão: Popmundo Utils v1.3.6 → template

Plano para reescrever o Popmundo Utils (6212 linhas num arquivo) com o template React + shadcn deste repositório. O levantamento detalhado de cada módulo, com seletores, chaves e bugs, está em [`analise-v1.3.6.md`](analise-v1.3.6.md).

## O que existe hoje

Seis módulos, abertos um por vez por um select num card flutuante:

| Módulo | Faz | Fala com o servidor | Estado entre recarregamentos | Risco |
| --- | --- | --- | --- | --- |
| Banda - Capturador de shows | Percorre páginas de show e exporta CSV | Navegação real, página a página | Fila + lista de shows | Médio |
| Banda - Manutenção da banda | Conserta equipamento e transporte, paga a equipe | fetch + POST de formulário | Nenhum | Baixo (mas gasta dinheiro) |
| Cia - Manutenção da companhia | Repara os locais de cada companhia | fetch + POST | Nenhum | Baixo |
| Char - Assistente de viagem | Jato VIP, voo padrão ou outros veículos | fetch + postbacks ASP.NET | Nenhum | Alto (gasta dinheiro, seletores soltos) |
| Char - Interação | Lê Relacionamentos e interage com cada personagem | Navegação real + iframe + fetch | Máquina de estados no localStorage | Muito alto |
| Char - Controle do Blog | Seguidores x blogs marcados, seguir de volta, remover, indicadores nos comentários | fetch + iframe oculto | Só a aba ativa | Médio |

## Decisões

As decisões 1 a 3 foram tomadas em 10/12/2026; a 4 depende da sua revisão da lista de mudanças.

### 1. Dados de quem já usa o script

O GM storage é separado por script instalado: o script novo **não enxerga** o que o antigo gravou com `GM_setValue`. Mas o antigo grava tudo duas vezes, no GM e no `localStorage`, e o `localStorage` é da origem do jogo, visível para o script novo.

**Decidido:** o script novo guarda os dados com `GM_getValue`/`GM_setValue`, como o antigo, então sai o `grant: "none"` e o script passa a rodar no sandbox do gerenciador (usar `unsafeWindow` para globais da página). Na primeira execução em cada servidor, importa uma vez do `localStorage` as chaves que valem a pena e grava no GM com `scopedId()`:
- `popmundo_shows_capturados_v1` (shows capturados);
- `<meuCharId>-interact-<uid>` (prioridades da interação: o dado mais trabalhoso de refazer);
- `popmundo_utils_blog_tab_v1` (aba do blog).

O resto (flags e progresso da interação, fila do capturador) não se importa. Cada tipo só é importado quando o módulo dele fica pronto: até lá o jogador continua usando a v1 para aquele módulo, e ela continua gravando. A importação só acha o que o antigo deixou no `localStorage` do endereço em que roda (`74.popmundo.com` ≠ `91.popmundo.com`), então a marca de "já importado" é por endereço, e a mesclagem não duplica.

O GM storage, ao contrário, é um só para todos os endereços. Os dados ficam no escopo global, com o id do personagem na chave quando são de um personagem, e shows únicos pelo caminho da URL: a suposição é que os números são endereços do mesmo jogo, e o jogador pode cair em outro a cada login (a confirmar). O estado da execução em andamento continua no `sessionStorage` da aba (decisão 3).

Com grants, o build deixa de rodar como script comum numa página de teste: o teste com página falsa precisa de um substituto simples para `GM_getValue`/`GM_setValue`.

O nome é o mesmo, mas o namespace muda, então o gerenciador mantém os dois instalados e os dois rodam juntos. A v1 só deve ser removida quando todos os módulos estiverem convertidos. Enquanto convivem, o botão da v2 fica no mesmo canto que o painel da v1 (inferior esquerdo): a posição final sai do design.

### 2. Painel modal ou flutuante

Os painéis originais não são modais: o jogador continua clicando no jogo com o painel aberto. O Dialog do template é modal (escurece a página e trava o scroll).

**Decidido:** um painel flutuante não modal, que substitui o Dialog como casca do roteador: ancorado num canto, com minimizar e aberto/fechado salvo no `sessionStorage` (o Popmundo recarrega a cada clique). Dialog fica só para confirmações. Essa decisão define a casca que o design vai desenhar.

### 3. Execução que sobrevive ao clique no jogo

Cada clique no jogo recarrega a página e desmonta o app, então uma execução por fetch para no primeiro clique. Na fila de 750 ms, o tempo de uma execução fica mais ou menos assim:
- capturar 20 shows: ~15 s;
- manutenção da banda ou de 5 companhias: ~5-10 s;
- interação com uma lista inteira de Relacionamentos (4 a 6 requisições por personagem): vários minutos (100 personagens ≈ 6-8 min).

As opções:
- **Retomar com "Continuar":** a execução fica salva e o painel mostra "interrompida, continuar?". Nada roda sem clique, mas o jogador precisa voltar ao painel depois de cada clique no jogo.
- **Retomar sozinho, só para uma execução que o jogador iniciou:** a execução fica salva no `sessionStorage` da aba e continua ao recarregar, até terminar ou ser parada. Quebra a regra "nada ao carregar" apenas nesse caso explícito.

**Decidido:** retomar sozinho, só para a execução iniciada pelo jogador, só na mesma aba, e com o botão Parar sempre visível. Para a interação, que dura minutos, "Continuar" a cada clique seria inviável.

Nos dois casos, ao retomar o motor **relê a página antes de decidir**: se a recarga caiu no meio de um POST, não dá para saber se ele chegou, então nunca reenvia às cegas. Isso importa sobretudo nas ações que gastam dinheiro.

### 4. Port fiel ou com correções

**Recomendação (em aberto):** com correções. As mudanças de comportamento estão listadas abaixo, para você aprovar ou cortar uma por uma.

## Mudanças de comportamento propostas

**Dinheiro e ações sem volta**
1. Confirmação com o valor lido da página antes de: pagar a equipe, fretar jato, comprar passagem, partir de veículo.
2. Confirmação antes de remover um blog dos marcadores.
3. Toda ação confere o resultado na resposta do jogo (mensagem de sucesso/erro), em vez de considerar HTTP 200 como sucesso.
4. Viagem aborta quando cidade, destino, data ou hora não casam exatamente, em vez de seguir com o que estiver selecionado.

**Requisições**
5. Nada de requisição ao carregar a página. Hoje acontece na viagem (página da cidade e do voo ao montar), no blog (2 GETs em toda página de blog) e na pré-leitura da interação. Tudo passa a ser disparado por clique.
6. Todas as requisições pela fila `timedFetch` (750 ms entre chamadas, compartilhada entre scripts). Fica mais lento que os 350 ms de hoje, mas o jogo desconecta quem pede demais.
7. Motores por fetch em vez de navegar a aba ou usar iframe: capturador (busca as páginas de show), interação (busca e posta os formulários) e, se o pedido do `toggleBookmark` for capturado, o blog. A aba não sai do lugar enquanto roda, mas um clique do jogador no jogo recarrega a página e interrompe a execução (veja a decisão 3).
8. Uma execução por vez em todo o script: o painel bloqueia iniciar outra enquanto uma roda.

**Interação**
9. Personagens com "pular" são descartados antes de qualquer requisição (hoje o personagem ainda anda até eles).
10. Sem cair para outra categoria: quem é só amigável nunca recebe interação romântica.
11. A execução fica salva com `scopedId()` no `sessionStorage` da aba, então uma segunda aba não é sequestrada. A forma de retomar segue a decisão 3.
12. Limites e vigia: tempo máximo por passo, parada ao perder a sessão, e um teto de interações por personagem.

**Limpeza**
13. Remover valores do autor fixos no código: artista `2783770` e o nome `shows_7th_spektarvolk.csv`.
14. `alert`/`confirm` trocados por notificações do jogo (`notifySuccess`/`notifyError`) e Dialog.
15. Companhias sempre de `/ChooseCompany`, nunca da página atual.
16. Manter o crédito "Criado por Arcilio" (numa página Sobre ou no rodapé do painel).

## Fase 0: fundação (feita)

Antes de qualquer módulo:

- **Identidade:** `SCRIPT_ID = "popmundo-utils"`, `SCRIPT_NAME = "Popmundo Utils"`, versão `2.0.0`, `match` com `http://` e `https://`, descrição.
- **`noframes: true`** no header, desde já: o script nunca deve subir dentro de um iframe (hoje cada iframe dos módulos sobe uma cópia inteira dele). Se o iframe do blog continuar, quem o controla é o painel, pelo `contentDocument`.
- **Motor de execução:** uma execução por vez, salva no `sessionStorage` com `scopedId()`, com Parar, retomada (decisão 3) e releitura da página antes de qualquer POST retomado. Cada passo tem um sinal de cancelamento que os helpers de requisição respeitam.
- **Casca:** painel flutuante (decisão 2), home com os 6 módulos como cards, uma rota por módulo, página Sobre. Remove a página de demonstração das utils e a do personagem.
- **Header e storage:** tirar `grant: "none"` (o build declara os grants usados); helper tipado sobre `GM_getValue`/`GM_setValue` com `scopedId()` (dados globais, marca de importação por endereço); importador das chaves antigas do `localStorage` (decisão 1); substituto dos GM_* para a página falsa de teste.
- **`timedFetch`**, lacunas que achei no código:
  - o cache vale por padrão também para POST: mudar para nunca cachear o que não for GET;
  - só devolve o texto: falta uma versão que devolva também a URL final (para saber onde um `MoveToLocale` caiu ou se a sessão caiu na página de login).
  - O formato do estado compartilhado em `window` não muda, para continuar compatível com outros scripts do template.
- **Formulários ASP.NET** em `src/popmundo/utils/` (o mesmo código hoje repetido em quatro módulos):
  - `loadPage`, `serializeForm`, `submitForm` (resolve `form.action` contra a URL final), `clickButton` (inclui `input type=image`), `postBack`, `parsePostBack`, `selectAndPostBack`;
  - `selectOption` sem casamento parcial;
  - `isLoggedInUrl`/`SessionLostError` para sessão caída (pela URL final; o `div.idHolder` não serve, veja a Fase 1);
  - `gamePageUrl` para montar a URL de páginas com formulário;
  - o resultado de uma ação vem de `fetchPageNotification()`, que já existia.
- **Injeção na página do jogo:** helper para estilo de página com `scopedId()`. Os indicadores do blog e a coluna de prioridade da interação ficam fora do shadow root.
- **Docs:** CLAUDE.md e README reescritos para este script, mantendo as regras do template.

## Fases por módulo, do menor para o maior risco

Cada fase termina com build, teste em página falsa e um checklist para você rodar no jogo.

1. **Manutenção da banda + companhia (feita).** Uma tarefa do motor para cada (`src/popmundo/band/`, `src/popmundo/company/`), sobre `runButtonAction` (`src/popmundo/actions.ts`): abre a página, sem botão não há nada a fazer, clica, confere se o botão sumiu e lê a notificação do jogo. Sem confirmação antes de pagar a equipe (decidido: igual à v1). Companhias sempre de `/ChooseCompany`.

   Conferido no jogo (dez/2026, só leitura, com a ferramenta do Popmundo):
   - transporte em `/Artist/Vehicle/<id>` (singular); equipe em `/Artist/Crew/<id>`; `/Artist/Vehicles` e `/Artist/Staff` (os fallbacks da v1) caem na página principal da banda;
   - sem conserto pendente, a página do equipamento e a do transporte mostram só um aviso, sem botão;
   - a página da equipe, com salários em dia, não tem botão de pagar nem escolha de dias;
   - `/Artist/PayMembers/<id>` executa uma ação ao abrir: não chamar;
   - o número no topo de cada página é o id da entidade dela (a banda, na página da banda), e não aparece em `/ChooseCompany`; tudo indica que é o `div.idHolder` (a confirmar no HTML).

   Falta conferir no jogo: os ids dos botões (`..._btnRepairAll`, `..._btnPayAll`, select `..._ddlPayDays`) numa página com pendência, e a página de locais de uma companhia (nenhum personagem conferido tinha companhia).
2. **Capturador de shows (feito).** Página no painel: carregar a lista de shows passados ou próximos (só no clique), capturar um intervalo dela ou seguir os links « / » a partir de um show (até 200), exportar CSV (mesmas colunas da v1, nome `shows_popmundo_<data>.csv`) e limpar (com confirmação). A tarefa (`src/popmundo/shows/capture-task.ts`) busca cada página de detalhes pela fila, um passo por show, e grava com `upsertShow` (único pelo caminho da URL). A leitura (`parse.ts`) prefere ids e links (a nota vem do link `/Help/Scoring/<n>`) e usa os rótulos só de plano B; estrelas via `renderGameScripts` + `title`. O id da banda vem de `/Artist` (corrige a v1, que às vezes pegava o id da apresentação). Os shows da v1 são importados ao ficar pronto.

   Conferido no jogo (dez/2026, pelo texto das páginas): lista com data (e a chave de ordenação oculta), cidade e link "Detalhes"; nos próximos, a cidade vem como "Clube em Tromsø"; detalhes com os rótulos esperados; « é o show anterior (mais antigo) e » o seguinte; show que falhou não tem equipamento, mídia, crítica completa nem integrantes.

   Falta conferir no HTML: os ids `ctl00_cphLeftColumn_ctl01_*` (vêm da v1), o formato do `title` das estrelas e se a lista de passados tem paginação.
3. **Controle do blog (feito).** Página no painel: carregar/atualizar as listas (só no clique; ficam 15 min na aba), resumo (seguidores, mútuos, não seguem de volta), abas (salva no storage, importada da v1), busca sem acento e uma ação por pessoa. Indicadores nos comentários das páginas de blog (👀 segue você, ✅/➕ você segue, ⭐ dono do blog), injetados na página com CSS próprio, sem requisição: mostram "?" até as listas serem carregadas, e o popup (no shadow root, posicionado ao lado do indicador) tem o botão para carregar e a ação.
   - **Remover:** POST do botão `btnDelete` (botão de imagem) da linha do blog em `/Character/Bookmarks`, por fetch; sem iframe.
   - **Seguir:** o ícone do blog chama `toggleBookmark(this, 5, <id>)`, cuja requisição não conhecemos; a página do blog abre num iframe oculto novo (na fila do `timedFetch`, removido no fim) e o ícone é clicado lá. Só clica quando lê o estado pela imagem (`BkmNOff` = não marcado; `BkmYOff` = marcado, conferido no HTML real); a v1 clicava às cegas.
   - Os dois conferem relendo os favoritos. Uma ação por vez, compartilhada entre o painel e o popup.

   Conferido no jogo (dez/2026, pelo texto): seguidores em `/Character/BlogFollowers` como links `/Character/<id>`; o blog de um personagem é `/Character/Blog/<id do personagem>`; os comentários aparecem como "#1. texto … autor".

   Falta conferir no jogo: a página de favoritos com blogs marcados (o Troy não tinha nenhum) e o botão `btnDelete`; os nomes das imagens do ícone; a paginação das listas; e a requisição do `toggleBookmark` (DevTools → Network ao clicar no ícone de um blog), que trocaria o iframe por um POST direto.

4. **Assistente de viagem (feito).** Página no painel: destino (as 49 cidades, por id, em `src/popmundo/travel/cities.ts`) e três abas. Compra direto, sem confirmação (decidido pelo usuário), mas só com tudo casando exatamente; um passo só do motor, e se a página recarregar no meio, não reenvia (avisa para conferir os voos).
   - **Jato VIP:** `/City/PrivateJet/<destino>` (a origem é a cidade atual): lê duração e preço da caixa da passagem, marca as opções (`chkBringBand`, `chkKids` e até duas especiais: `chkGroupies`, `chkSleep`, `chkFlirt`, `chkMovie`) e aperta `btnPurchaseTicket`. Sem passagem (já está lá, ou não é VIP), não compra.
   - **Voo padrão:** `/City/BookFlight/<partida>`: os selects não têm postback (`ddlFromCity`/`ddlToCity` com o id da cidade, `ddlDays` `AAAA-MM-DD`, `ddlHours` `06:00:00` a `21:00:00` de 3 em 3 h); `btnShowFlightInfo` traz a passagem e `btnBookFlight`; antes de comprar, as escolhas são reaplicadas nos selects da resposta. A partida padrão é a cidade atual, lida do menu de `/City`.
   - **Outros veículos:** `/City/RoadTrip/<destino>` lista os veículos (caixa com `h2` e a duração) com um `repVehicles$ctlNN$btnRoadTrip` cada; "Ver veículos" carrega a lista (clique) e cada veículo tem o seu botão.
   - O resultado vem de `fetchPageNotification` (como o `popmundo-mcp`); recusa do jogo vira erro.

   Conferido no HTML real (dez/2026, `paginas-jogo/`), com testes na página falsa servindo essas páginas: os três formulários, o corpo dos POSTs e a cidade atual. A v1 adivinhava tudo isso por texto e postback; a hora "00:00" que ela oferecia nem existe.

   Falta conferir no jogo: a página de resposta do "Ver passagem" (com `btnBookFlight`) e a mensagem depois de cada compra.

   **Achados do HTML real que corrigiram fases anteriores:** a função dos integrantes de um show fica numa coluna própria (fase 2; corrigido) e as estrelas têm ponto decimal ("3.5 de 5 estrelas"); o ícone de marcador do blog é `BkmYOff`/`BkmNOff` (Y = marcado), não `BkmNOn` como a v1 supunha (fase 3; corrigido); o Troy segue um blog, que aparece no repeater `repBlogs` com o botão de imagem `btnDelete` na mesma linha; os ids das páginas de show, o `action` relativo dos formulários e o `div.idHolder` com o id da entidade da página foram confirmados.

5. **Interação.** Por último: é o módulo maior e o mais arriscado. Motor por fetch, fila de alvos montada uma vez, execução salva e retomável, limites e vigia. A coluna de prioridade continua na página de Relacionamentos, e a execução (contadores, log, parar) no painel.

## O que precisa do jogo de verdade

O teste com página falsa não confirma seletores nem postbacks. A lista completa, com o que cada item bloqueia, está no fim da análise. Os que bloqueiam fase: controles e preço da viagem, `MoveToLocale` e o dropdown de interações, a paginação de Relacionamentos, e o pedido do `toggleBookmark`.

A fundação também deixou itens para conferir no jogo:
- **primeiro de tudo:** instalar o build no gerenciador e abrir o painel. Na página falsa o script rodou como script comum, sem o sandbox (fila no `unsafeWindow`, Web Lock, imports do `$`);
- para onde o jogo redireciona com a sessão expirada (a checagem de sessão caída exige que a URL final seja `<número>.popmundo.com/.../Popmundo.aspx/...`);
- se `fetchPageNotification()` traz a mensagem de sucesso/erro depois de uma ação feita por fetch;
- se `74.`, `91.popmundo.com` etc. são endereços do mesmo jogo (os dados ficam globais por isso).

Para levantar isso, há duas saídas:
- você salva o HTML das páginas (Ctrl+S) numa pasta do repositório que fica no `.gitignore` (as páginas têm nomes e ids de personagens, e o repositório é público): também vira base para as páginas falsas de teste;
- eu leio as páginas pela ferramenta de leitura do Popmundo que existe nesta máquina, só leitura, com a sua conta e só se você autorizar.

## Telas para o design

Com as decisões acima, estas são as telas para levar ao design:
- casca: painel flutuante com cabeçalho, voltar, minimizar; home com os 6 módulos; Sobre;
- manutenção da banda e companhia: ação, progresso, log, confirmação com valor;
- capturador: modos rápido e por intervalo, progresso, shows salvos, exportar;
- blog: resumo, abas, busca, lista com ações; popup do indicador; indicadores nos comentários (na página do jogo);
- viagem: destino, modo, opções do modo, resumo com preço e confirmação;
- interação: contadores, execução (iniciar, parar, continuar), log; coluna de prioridade na página de Relacionamentos.
