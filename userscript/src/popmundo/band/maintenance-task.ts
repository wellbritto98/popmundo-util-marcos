/**
 * Banda - Manutenção: conserta o equipamento de palco e o transporte e paga a equipe técnica,
 * em segundo plano, um passo por ação.
 *
 * Páginas conferidas no jogo (dez/2026): `/Artist/Equipment/<id>`, `/Artist/Vehicle/<id>`
 * (singular) e `/Artist/Crew/<id>`. Sem veículo, a página do transporte cai na página principal
 * da banda; sem conserto pendente, só aparece um aviso, sem botão. Os ids dos botões vêm da v1
 * (`ctl00_cphLeftColumn_ctl01_btnRepairAll`, `..._btnPayAll`, select `..._ddlPayDays`) e ainda
 * precisam ser vistos numa página com conserto ou pagamento pendente.
 */

import type { StepContext } from "@/lib/run";
import { registerRun } from "@/lib/run";
import { gamePageUrl, loadPage, notifySuccess, qsa, SessionLostError, selectOption } from "@/popmundo/utils";
import { type ActionResult, type ButtonAction, firstMatch, runButtonAction } from "../actions";

export const BAND_MAINTENANCE_ID = "manutencao_banda";

interface BandAction extends ButtonAction {
  label: string;
}

const PAY_DAYS = "7";

function actions(artistId: number): BandAction[] {
  return [
    {
      label: "Consertar equipamento",
      path: `/World/Popmundo.aspx/Artist/Equipment/${artistId}`,
      findButton: (doc) => firstMatch(doc, ["#ctl00_cphLeftColumn_ctl01_btnRepairAll", 'input[id$="btnRepairAll"]']),
    },
    {
      label: "Consertar transporte",
      path: `/World/Popmundo.aspx/Artist/Vehicle/${artistId}`,
      findButton: (doc) => firstMatch(doc, ["#ctl00_cphLeftColumn_ctl01_btnRepairAll", 'input[id$="btnRepairAll"]']),
    },
    {
      label: "Pagar a equipe",
      path: `/World/Popmundo.aspx/Artist/Crew/${artistId}`,
      findButton: (doc) => firstMatch(doc, ["#ctl00_cphLeftColumn_ctl01_btnPayAll", 'input[id$="btnPayAll"]']),
      prepare: (page) => {
        // A v1 pagava 7 dias. Se o select existe e não tem 7, não paga outro valor.
        const select = firstMatch<HTMLSelectElement>(page.doc, ['select[id$="ddlPayDays"]']);
        if (select && !selectOption(select, { value: PAY_DAYS })) {
          throw new Error(`Opção de ${PAY_DAYS} dias não encontrada para pagar a equipe`);
        }
      },
    },
  ];
}

/** Id da banda nos links da página da banda (`/Artist/RankingCompetition/<id>` e afins). */
export function parseArtistId(doc: Document): number | null {
  for (const link of qsa<HTMLAnchorElement>('a[href*="/Artist/"]', doc)) {
    const match = /\/Popmundo\.aspx\/Artist\/(?:RankingCompetition|Boost|Message|Vehicle|Crew|Equipment)\/(\d+)/i.exec(
      link.getAttribute("href") ?? "",
    );
    if (match) return Number(match[1]);
  }
  return null;
}

export interface BandMaintenanceState {
  artistId: number | null;
  /** Próxima ação (índice em `actions`). */
  next: number;
  done: number;
  nothing: number;
  failed: number;
}

const OUTCOME_TEXT: Record<ActionResult["outcome"], string> = {
  done: "feito",
  nothing: "nada a fazer",
  uncertain: "enviado, mas o botão continua na página: confira no jogo",
  error: "o jogo recusou",
};

async function step(state: BandMaintenanceState, ctx: StepContext) {
  if (state.artistId === null) {
    ctx.message("Procurando a banda...");
    const page = await loadPage(gamePageUrl("/World/Popmundo.aspx/Artist"), { signal: ctx.signal });
    const artistId = parseArtistId(page.doc);
    if (artistId === null) {
      ctx.log("Nenhuma banda encontrada para este personagem.", "error");
      ctx.message("Sem banda");
      return { state, done: true };
    }
    ctx.log(`Banda ${artistId}`);
    return { state: { ...state, artistId } };
  }

  const list = actions(state.artistId);
  const action = list[state.next];
  ctx.message(`${action.label}...`);
  ctx.progress(state.next, list.length);

  let result: ActionResult;
  try {
    result = await runButtonAction(action, ctx.signal);
  } catch (error) {
    // Parar e sessão caída encerram a execução; os outros erros ficam só nesta ação.
    if (ctx.signal.aborted || error instanceof SessionLostError) throw error;
    result = { outcome: "error", message: error instanceof Error ? error.message : String(error) };
  }

  const kind = result.outcome === "done" ? "success" : result.outcome === "nothing" ? "info" : "error";
  // Passo cortado por um recarregamento e nada pendente agora: o envio de antes deve ter chegado.
  const outcomeText =
    ctx.interrupted && result.outcome === "nothing"
      ? "nada pendente agora (o envio de antes do recarregamento deve ter chegado)"
      : OUTCOME_TEXT[result.outcome];
  ctx.log(`${action.label}: ${outcomeText}${result.message ? ` (${result.message})` : ""}`, kind);

  const next: BandMaintenanceState = {
    ...state,
    next: state.next + 1,
    done: state.done + (result.outcome === "done" ? 1 : 0),
    nothing: state.nothing + (result.outcome === "nothing" ? 1 : 0),
    failed: state.failed + (result.outcome === "error" || result.outcome === "uncertain" ? 1 : 0),
  };
  ctx.progress(next.next, list.length);

  const finished = next.next >= list.length;
  if (finished) {
    const summary = `Manutenção da banda: ${next.done} feito(s), ${next.nothing} sem pendência, ${next.failed} com problema.`;
    ctx.message(summary);
    notifySuccess(summary);
  }
  return { state: next, done: finished };
}

export const bandMaintenanceTask = registerRun<BandMaintenanceState>({
  id: BAND_MAINTENANCE_ID,
  title: "Manutenção da banda",
  describe: (state) => (state.artistId === null ? "procurar a banda" : `ação ${state.next + 1}`),
  step,
});

export const BAND_MAINTENANCE_INITIAL: BandMaintenanceState = { artistId: null, next: 0, done: 0, nothing: 0, failed: 0 };

/** Rótulos das ações, para a página. */
export const BAND_ACTION_LABELS = actions(0).map((action) => action.label);
