# Análise do Popmundo Utils v1.3.6 (script original)

Levantamento do script original (`popmundo_utils_v1.3.6.user.js`, fora deste repositório; 6212 linhas, um IIFE com DOM puro, `@grant GM_getValue, GM_setValue`), feito antes da conversão para o template. Os números de linha se referem a esse arquivo. O plano está em [`plano-conversao.md`](plano-conversao.md).

"Verificar no jogo" marca o que o código não mostra e só dá para confirmar numa página real.

## Estrutura geral

| Linhas | Parte |
| --- | --- |
| 1-190 | Header, constantes (`ATRASO_MS=1200`, `DELAY_COMPANHIA_MS=350`, `DELAY_INTERACAO_MS=350`), chaves de storage, `BLOG_PATHS`, `ACOES_MANUTENCAO`, `INTERACOES_POPMUNDO` (41 amigáveis, 20 românticas), `HORARIOS_VOO_PADRAO`, `CIDADES_PADRAO_POPMUNDO` (nomes em português), flags globais de execução |
| 191-260 | Helpers: `lerValor`/`gravarValor` (gravam no GM **e** no localStorage; na leitura o GM ganha), `sleep`, `parseHTML`, `limparTexto`, `obterTextoSemSortkey`, `obterEstrelas`, `obterValorPorRotulo` |
| 260-1165 | Banda - Capturador de shows |
| 1166-1469 | Banda - Manutenção da banda (+ helpers de requisição em segundo plano, 1176-1225) |
| 1470-1784 | Cia - Manutenção da companhia |
| 1785-2992 | Char - Assistente de viagem |
| 2993-4464 | Char - Interação |
| 4465-5952 | Char - Controle do Blog |
| 5953-6212 | Painel principal (`SCRIPTS_DISPONIVEIS`, select que monta um módulo por vez) e montagem |

**Painel principal:** card fixo no canto inferior esquerdo, com um `<select>` dos 6 módulos. Montar um módulo desmonta os outros; o id do módulo ativo fica em `popmundo_script_ativo_v1`. Se a fila do capturador estiver ativa, o capturador é forçado como ativo. Em páginas de blog, sempre injeta os indicadores do blog, seja qual for o módulo. Sem `@noframes`: o script inteiro também roda dentro dos iframes que os próprios módulos criam.

Cada módulo desenha seu próprio card fixo (canto inferior direito, 312px, estilos inline, botão de minimizar, rodapé "Criado por Arcilio").

**Helpers de requisição (1176-1225), usados por manutenção, companhia, viagem e interação:**
- `buscarPaginaBackground(url)`: `fetch` GET com `credentials: 'include'`, sem fila.
- `coletarDadosFormulario(doc, form)`: todo input/select/textarea com nome (sem checkbox/radio desmarcado e sem botões), mais `__VIEWSTATE`, `__VIEWSTATEGENERATOR`, `__EVENTVALIDATION`, `__PREVIOUSPAGE`.
- `enviarFormularioBackground(url, body)`: POST urlencoded para a **URL buscada**, não para `form.action`.

---

## 1. Banda - Capturador de shows (260-1164)

**O que faz:** percorre as páginas de detalhes de show da banda, extrai os dados de cada uma para uma lista e exporta CSV.
- **Captura rápida:** direção (anterior/próximo) e quantidade N (1-200, padrão 20). Começa da página de detalhes atual, do show escolhido no select "início" de uma página de lista, ou abre a lista antes. Segue os links « / » do jogo.
- **Captura aprofundada:** botões abrem a lista de shows passados ou próximos; dois selects (início e fim) com todos os shows; captura exatamente esse intervalo (`construirIntervaloShows`, 447).
- Ao terminar, `alert`. "Exportar CSV" baixa o arquivo; "Limpar" pede `confirm`.

**Páginas e seletores:**
- Rotas: `/Artist/PerformanceDetails/`, `/Artist/PastPerformances/<id>`, `/Artist/UpcomingPerformances/<id>`.
- Detalhes (`extrairDadosShow`, 267): ids sob `#ctl00_cphLeftColumn_ctl01_` (`lnkVenue`, `lnkVenueCity`, `trAudience`, `trArtistProfit`, `trStageEquipment`, `trMediaExposure`, `divSetlistRating`, `lnkPreviousShow`, `lnkNextShow`), mais `#ppm-content .box` e `table.data`.
- Texto em português: rótulos "Horário" e "Preço do ingresso", h2 "crítica curta", regex `músicas foram tocadas` e `No geral, o show de ... foi`, th "integrantes", `div[title*="estrelas"]`.
- Lista (`listarShowsComDataHora`, 416): `#tableold tbody tr` ou `table.data tbody tr` com link `PerformanceDetails`.

**Servidor:** nenhum fetch. Navega de verdade (`location.href`), esperando 1,2 s em cada página de detalhes.

**Estado persistente (GM + localStorage):**
- `popmundo_shows_capturados_v1`: array de `{local, cidade, horario, publico, lucros_artista, equipamento_palco, exposicao_midia, preco_ingresso, musicas_tocadas, nota_show, resenha_setlist, avaliacao_integrantes, url}`, upsert por `url`.
- `popmundo_fila_captura_v1`: `{ativo, direcao, limite, feitos, urlsAlvo, indiceAtual}`. A fila sobrevive ao recarregamento: a cada montagem, em página de detalhes captura e avança; em página de lista navega para o próximo alvo.

**CSV:** `shows_7th_spektarvolk.csv`, BOM UTF-8. Colunas: Local, Cidade, Horário, Público, Lucros do artista, Equipamento de palco, Exposição à mídia, Preço do ingresso, Músicas tocadas, Nota do show, Resenha do setlist, Avaliação dos integrantes (`Nome (função): estrelas | ...`), URL.

**Bugs e pontos frágeis:**
- Valores do autor fixos no código: artista `'2783770'` como fallback (401) e o nome do CSV.
- `obterIdArtista` pode devolver o id da **apresentação** em vez do artista (regex do path em `PerformanceDetails`).
- Com a fila ativa, abrir qualquer página de detalhes (até de outra banda) captura e avança; não confere a URL alvo. Só sai com "Parar".
- `obterValorPorRotulo` lê só a primeira `.box table`: Horário e Preço podem vir vazios.
- Em modo intervalo, `direcao`/`limite`/`feitos` são gravados mas não decidem nada.
- As estrelas vêm de scripts inline (`drawStarCount`), que não rodam num documento buscado por fetch: usar `renderGameScripts`/`starsScriptRegex`.

---

## 2. Banda - Manutenção da banda (1166-1468)

**O que faz:** um botão, "Executar manutenção", roda em sequência e em segundo plano:
1. Consertar equipamento: link "Equipamento", fallback `/Artist/Equipment`, botão `ctl00_cphLeftColumn_ctl01_btnRepairAll`.
2. Consertar transporte: "Transporte", fallback `/Artist/Vehicles`, mesmo botão.
3. Pagar a equipe: "Equipe", fallback `/Artist/Staff`, select `..._ddlPayDays` = `'7'`, botão `..._btnPayAll`. **Gasta dinheiro sem confirmação.**

**Servidor:** GET, serializa o form do botão, POST para a mesma URL. 350 ms antes de cada POST, 400 ms entre ações.

**Estado:** nenhum; só a flag em memória `manutencaoRodando`.

**Bugs:** a resposta do POST é ignorada ("Concluído" sem conferir); "nada para consertar" conta como erro; o link é achado por texto exato em português na página atual e pode pegar outro; os fallbacks não têm id da banda (com várias bandas o alvo fica indefinido); `select.value='7'` vira `''` se a opção não existir.

---

## 3. Cia - Manutenção da companhia (1470-1783)

**O que faz:** "Reparar todos os locais" acha as companhias do jogador e, para cada uma, envia a ação de reparar locais. Botão vira "Parar reparo" durante a execução (para depois da companhia atual).

**Seletores:** ids de companhia em `a[href*="/World/Popmundo.aspx/Company/"]` (`/Company/(\d+)$`), lidos **da página atual** primeiro e só depois de `/ChooseCompany`. Por companhia: GET `/Company/Locales/<id>`; botão `input[type=submit][value="Repair Locales"]`, `[value*="Repair"]`, `input[id*="btnRepair"]`, `input[name*="btnRepair"]`.

**Servidor:** GET, POST do form, 350 ms entre companhias. Confere o resultado: se o botão ainda está na resposta, avisa "pode não ter sido concluído".

**Bugs:** ler companhias da página atual pega companhias de outros (página de local, perfil de outro jogador); o certo é sempre buscar `ChooseCompany`. Desmontar não para o laço.

---

## 4. Char - Assistente de viagem (1785-2992)

**O que faz:** escolhe cidade de destino e modo, e viaja em segundo plano por fetch. Os três modos começam igual (bloco copiado 3 vezes): GET da página City, escolhe o destino no select da coluna direita ("Selecione a cidade"), postback do select.
- **Jato VIP:** link "Alugar Jato VIP", marca checkboxes das opções escolhidas (6 opções; "escolher somente duas" não é imposto), POST "Fretar Jato privado". **Gasta dinheiro.**
- **Voo padrão:** link "Marcar voo padrão"; postback de cidade de partida, data e hora; destino sem postback; POST "Ver passagem"; POST do **primeiro** "Comprar passagem". **Gasta dinheiro.**
- **Outros veículos:** link "Outros veículos", POST "Pé na estrada!" com o veículo que estiver selecionado por padrão.

**UI:** select de cidade (da página, ou da lista fixa em português, ou de um GET da página City **ao montar**), select de modo, opções do modo (checkboxes do jato; data e hora do voo, com outro GET **ao montar** o modo), botão Viajar, status, `alert` no sucesso.

**Seletores e texto:** cidade atual por `#ctl00_cphLeftColumn_ctl01_lnkCity`/`lblCity` e fallbacks soltos; select de cidade por id/nome `/city|cidade|dest|travel/` **ou ≥15 opções**; links por substring (`flight`, `jet`, `charter`, `vehicle`); botões por substring perigosa (`'ir'` casa "Sair"). Muito texto em português (rótulos, botões, cidades, formato de data `d/m/yyyy`).

**Sequência de requisições:**

| Modo | Requisições |
| --- | --- |
| Jato | GET City → POST select cidade → GET Jato → POST Fretar |
| Voo | GET City → POST select cidade → GET Voo → até 3 POSTs de select → POST Ver passagem → POST Comprar |
| Veículos | GET City → POST select cidade → GET Veículos → POST Pé na estrada |

**Estado:** nenhum. Recarregar no meio aborta, talvez depois de mudar a cidade e antes da compra.

**Bugs:** sem confirmação e sem preço; sucesso = HTTP 200 (não lê a mensagem do jogo); se a cidade não casa, segue em silêncio e pode viajar para o lugar errado; fallback usa o select da **página viva** e dispara `change` real; resultado do select de destino ignorado; casamento parcial de hora ("00:00" pode virar 10:00 ou 20:00) e de data (`1/2` casa `11/12`); `querySelectorAll('*')` pesado; requisições ao montar.

---

## 5. Char - Interação (2993-4464)

**O que faz:** lê todas as páginas de Relacionamentos, conta prioridades (amigável, romântica, pular) e interage automaticamente com cada personagem.

**Fluxo:**
1. **Pré-leitura** (3847, 3757), ao escolher o módulo: acha o link de Relacionamentos (ou GET da página do personagem), lê página por página por GET/postback (350 ms), salva o resumo e navega para Relacionamentos.
2. **Na página de Relacionamentos** (4266): injeta a GUI (caixa no `#ppm-content` com log e botão "Iniciar"), uma coluna "Prioridade" com um select por linha, um iframe oculto e um listener de `message`.
3. **Laço do pai** (4104): para cada `a[href*="/Interact/Details/"]`, abre `/Character/<id>#<minhaCidade>` no iframe e espera a mensagem `interaction-frame-close` (sem timeout). No fim da página, postback para a próxima; recarrega e **retoma sozinho**. Na última, `alert` e recarrega.
4. **Trabalhador no iframe** (o próprio script, que roda no iframe):
   - `/Character/<id>`: lê local e cidade do alvo; se na mesma cidade e ainda não tentou, GET `/Locale/MoveToLocale/<loc>/<id>` (**o personagem anda até lá**); senão `/Interact/<id>`.
   - `/Locale/...`: assume que não entrou e vai para `/Interact/Phone/<id>`.
   - `/Interact/<id>` ou `/Interact/Phone/<id>`: escolhe a primeira interação disponível da categoria (cai para **qualquer** categoria se não houver), seleciona em `#ctl00_cphTopColumn_ctl00_ddlInteractionTypes` e clica `#ctl00_cphTopColumn_ctl00_btnInteract`. Repete até o dropdown esvaziar (verificar no jogo se o jogo remove as usadas).
5. **Parar:** botão "Parar interações", ou a guarda de saída (clicar num link fora de Relacionamentos). F5 **não** cancela: retoma do link 0 da página.

**Seletores e texto:**
- Alvos: `a[href*="/Interact/Details/"]` nas linhas de `table.data tbody tr`, reescritos para `/Character/<id>`; coluna nova no primeiro `.data thead tr`.
- Página do personagem: `.characterPresentation a[href*="/Locale/"]` e `[href*="/City/"]` (vale o último), nome nos nós de texto de `.charPresBox h2`; id do jogador por `.idHolder`.
- Página de interação: `#ctl00_cphTopColumn_ctl00_ddlInteractionTypes` (opção `0` ignorada), `#ctl00_cphTopColumn_ctl00_btnInteract`, `#ctl00_cphTopColumn_ctl00_hdrPeopleInfo a` (o segundo link é o alvo).
- Paginação: select `select[id*="ddlPage"]`, `[name*="Page"]` e o muito amplo `[id*="Page"]`; links `.pager a`, `.pagination a`; regex `__doPostBack('alvo','arg')` (usada 3 vezes).
- Texto em português: `/^próxima\s*>?$/`, `/^proxima/` (aceita `next`), `/página\s+\d+\s+de\s+(\d+)/`, `/relacionamentos/i`, `/^personagem$/i`.

**Máquina de estados do pai:**

```
PARADO --escolhe o módulo--> PRÉ-LEITURA (fetch) --fora de Relacionamentos--> navega para RELACIONAMENTOS
RELACIONAMENTOS --Iniciar--> RODANDO(página p, link i)
RODANDO --mensagem de fechamento do iframe--> RODANDO(i+1) ... i == total --> PÁGINA_FEITA
PÁGINA_FEITA --última--> alert, limpa flags, recarrega --> PARADO
PÁGINA_FEITA --tem próxima--> postback --> [recarrega] --> RELACIONAMENTOS + flag --> RODANDO(p+1, 0)
qualquer estado --Parar / guarda de saída--> PARADO ; F5 --> RODANDO(p, 0)
```

**Máquina de estados do iframe (um personagem):**

```
PERSONAGEM --local/cidade ocultos--> FECHA
PERSONAGEM --mesma cidade e não tentou mover--> MOVER (GET MoveToLocale) --> PERSONAGEM(movido) | LOCAL
PERSONAGEM(movido ou outra cidade) --> INTERAGIR ; LOCAL --> TELEFONE (Interact/Phone)
INTERAGIR/TELEFONE --opção disponível--> POST --> INTERAGIR (repete) ; --nenhuma ou pular--> FECHA ; outro caminho --> FECHA
```

**UI:** janela de status no canto superior direito (andamento, contadores total/amigável/romântico/pular, observações, Parar); GUI injetada na página de Relacionamentos com aviso para desligar popups de confirmação (link para `/User/Popmundo.aspx/User/ContentSettings`).

**Chaves de storage:**

| Chave | Onde | Formato | Observação |
| --- | --- | --- | --- |
| `interactScriptStarted` | localStorage | `'true'` | flag de execução, lida no pai e no iframe |
| `interactScriptPage` | localStorage | nº da página | gravada, nunca lida |
| `popmundo_interacao_progresso` | localStorage | `{atual,total}` | |
| `popmundo_interacao_processados_acumulado` | localStorage | número | |
| `popmundo_interacao_total_geral` | localStorage | número | |
| `popmundo_interacao_ultima_pagina_contada` | localStorage | nº da página | causa contagem errada |
| `interact-moved-target`, `interact-moved-loc` | localStorage | ids | |
| `interact-cid`, `interact-cname` | localStorage | id, nome | nunca limpas |
| `popmundo_interacao_currentCharacterId` | GM + localStorage | id | o iframe grava o id do **alvo** |
| `${meuCharId}-interact-${uid}` | GM + localStorage | `friendly`/`romance`/`skip` | **prioridades: os dados que valem importar** |
| `popmundo_interacao_resumo_relacoes_v1` | GM + localStorage | `{charId,idsChars[],totalChars,friendly,romance,skip}` | |
| `popmundo_interacao_auto_relacoes_v1`, `popmundo_interacao_forcar_100_v1` | GM + localStorage | `'0'` | mortas |

**Bugs e riscos:**
1. `skip` é checado tarde: personagens a pular ainda recebem visita, `MoveToLocale` (o jogador anda) e telefonema.
2. Cai para outra categoria: personagem só amigável pode receber interação romântica.
3. No iframe, o id do jogador pode sair errado (`.idHolder` ausente), ignorando as prioridades.
4. Contagem de progresso quebrada na troca de página.
5. Sem watchdog: botão ausente trava a execução; sessão perdida percorre a lista a ~350 ms por personagem.
6. Volume: pré-leitura sem fila (pode rodar 2-3 vezes), páginas inteiras no iframe uma atrás da outra. **Risco real de desconexão.**
7. Navegação dupla (click + `location.href`; `change` + `__doPostBack`).
8. `postMessage` com `'*'` e listener sem checar origem; nomes injetados com `innerHTML`.
9. Flag no localStorage é compartilhada entre abas: uma segunda aba é sequestrada.
10. A guarda de saída desliga **qualquer** módulo, dispara no próprio link de configurações (`target=_blank`) e não pega URL digitada nem voltar. Se a flag sobrevive, o trabalhador roda na **janela principal** em qualquer página `/Character/`, `/Locale/` ou `/Interact/`.

---

## 6. Char - Controle do Blog (4465-5952)

**O que faz:**
- Lê seguidores (`/Character/BlogFollowers`, `a[id*="repMain"]`) e blogs marcados (`/Character/Bookmarks`, `a[id*="repBlogs"]`). Compara por id (assume **id do blog = id do personagem**, verificar). Só lê a primeira página de cada lista (verificar paginação).
- Mostra resumo (seguidores, mútuos, sem volta), abas "Todos os seguidores" / "Não seguem de volta", busca por nome sem acento, botão Atualizar, lista com ação por linha.
- **Seguir de volta / Remover:** GET da página do personagem para achar o link do Blog, carrega o blog num **iframe oculto**, acha o ícone de marcador (`img[onclick*="toggleBookmark"]`, `toggleBookmark(this, 5, <id>)`; fallbacks `img[id*="bkmBlog"]`, `img[src*="BkmNOff|BkmNOn|BkmOn"]`) e clica. Remover tem fallback: botão `btnDelete` na página Bookmarks. Confere relendo Bookmarks.
- **Indicadores nos comentários** (só em páginas de blog): antes de cada autor, 👀 (segue você, ou cinza) e ✅/➕ (você segue o blog dele); ⭐ nos comentários do dono do blog. Clicar abre um popup de ação.

**Heurísticas e texto:**
- Página de blog: regex `/\/Character\/Blog\/\d+/`; dono do blog pelo id do path.
- Comentário (`nearestBlogCommentBox`, 5258): ancestral até 9 níveis acima, com texto de até 2500 caracteres casando `#\s*\d+\s*[.:]`; o autor é o último link de personagem dessa caixa. Área de busca: `#ctl00_cphLeftColumn`, `#cphLeftColumn`, `#ppm-main`, excluindo `#ctl00_cphRightColumn`, `#cphRightColumn`, `nav`, `header` e os nós do próprio script.
- Estado do marcador (4873), só PT/EN: `add bookmark|adicionar marcador|adicionar favorito` e `remove bookmark|delete bookmark|remover marcador|remover favorito`, no title/alt do ícone.
- Cabeçalho do blog `/blog\s+(de|of)\b/`; title/alt do ícone `marcador|bookmark|favorito|seguir|follow`; títulos de comentário `comments|comentários`, `add comment|adicionar comentário`; link `^blog$`.
- Menu lateral da página do personagem: `#ctl00_cphRightColumn, #cphRightColumn, .rightColumn, #ppm-sidemenu`.
- Botão de remover na página Bookmarks: `input[type=image|submit]` ou `button` com `btnDelete` no id ou nome.

**Injeção na página:** `<style id="char-controle-blog-style">` no `document.head` (painel, indicadores, popup), popup no `document.body`, MutationObserver no `body` (debounce 150 ms, nunca desconectado).

**Servidor:** GETs sem fila; atualizar = 2 GETs em paralelo; cada ação = GET + iframe + clique + espera fixa de 2,6 s + GET. Iframe: `src` com `#pmbr-<timestamp>`, timeout de 20 s.

**Estado:** só `popmundo_utils_blog_tab_v1` (aba ativa). O resto em memória.

**Bugs:**
- **Requisições sem clique:** 2 GETs em toda página de blog e em toda página do jogo enquanto o módulo for o salvo.
- O script roda dentro do próprio iframe (sem `@noframes`): cada carga no iframe sobe outra cópia, que faz seus GETs e monta o módulo salvo.
- Se o estado do ícone não é lido, clica mesmo assim: pode desmarcar o que já estava marcado.
- Fallbacks podem pegar o ícone ou link de outro blog; o GET da página do personagem é desnecessário (`BLOG_PATHS.blog(id)`).
- ⭐ marca o dono do blog, não o jogador.
- Remover age com um clique, sem confirmação; o ramo que abriria o popup a partir da lista é inalcançável.
- Popup aberto fora do módulo ativo tem botões sem ação.
- Provável bug: segunda ação no mesmo blog muda só o hash do iframe, não dispara `load`, e cai no timeout de 20 s.

---

## Verificar no jogo

| Item | Bloqueia |
| --- | --- |
| Ids reais dos controles da viagem (select de cidade, botões Fretar/Ver passagem/Comprar/Pé na estrada, tabela de voos) e onde aparece o preço | Viagem |
| Onde `MoveToLocale` cai em sucesso e em falha | Interação |
| Se o jogo remove do dropdown as interações já usadas; comportamento com popups de confirmação ligados | Interação |
| Paginação de Relacionamentos (controle "Próxima", select de página) | Interação |
| O que `toggleBookmark` envia (DevTools → Network) | Blog (decide se o iframe sai) |
| Paginação das listas de seguidores e marcadores; id do blog = id do personagem | Blog |
| Mensagem de sucesso/erro do jogo após cada POST (área de notificação) | Todos os que fazem ação |
| Página de companhias (`ChooseCompany`) e botão de reparo em outros idiomas | Companhia |
| Formato das páginas de shows passados/próximos e estrelas | Capturador |
