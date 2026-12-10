/**
 * Cia - Manutenção: repara os locais de cada companhia do personagem, em segundo plano, um
 * passo por companhia.
 *
 * As companhias vêm sempre de `/ChooseCompany` (a v1 lia os links da página atual e pegava
 * companhias de outros jogadores). Por companhia: `/Company/Locales/<id>` e o botão de reparar
 * locais. Os seletores do botão vêm da v1 e ainda precisam ser vistos no jogo: nenhum
 * personagem usado na conferência tinha companhia.
 */

import type { StepContext } from "@/lib/run";
import { registerRun } from "@/lib/run";
import { gamePageUrl, loadPage, notifySuccess, qsa, SessionLostError } from "@/popmundo/utils";
import { type ActionResult, firstMatch, runButtonAction } from "../actions";

export const COMPANY_MAINTENANCE_ID = "companhia";

export interface Company {
  id: number;
  name: string;
}

export interface CompanyMaintenanceState {
  /** `null` até ler `/ChooseCompany`. */
  companies: Company[] | null;
  next: number;
  repaired: number;
  nothing: number;
  failed: number;
}

/** Companhias listadas em `/ChooseCompany`: links `/World/Popmundo.aspx/Company/<id>`. */
export function parseCompanies(doc: Document): Company[] {
  const seen = new Map<number, Company>();
  for (const link of qsa<HTMLAnchorElement>('a[href*="/Company/"]', doc)) {
    const match = /\/Popmundo\.aspx\/Company\/(\d+)\/?$/i.exec(link.getAttribute("href") ?? "");
    if (!match) continue;
    const id = Number(match[1]);
    if (!seen.has(id)) seen.set(id, { id, name: (link.textContent ?? "").trim() || `Companhia ${id}` });
  }
  return [...seen.values()];
}

/** Botão de reparar locais. Pelo id primeiro (vale em qualquer idioma), depois pelo texto em inglês. */
function findRepairButton(doc: Document) {
  return firstMatch<HTMLInputElement>(doc, [
    'input[type="submit"][id*="btnRepair"]',
    'input[type="submit"][name*="btnRepair"]',
    'input[type="submit"][value="Repair Locales"]',
  ]);
}

const OUTCOME_TEXT: Record<ActionResult["outcome"], string> = {
  done: "locais reparados",
  nothing: "nada a reparar",
  uncertain: "enviado, mas o botão continua na página: confira no jogo (dinheiro suficiente?)",
  error: "o jogo recusou",
};

async function step(state: CompanyMaintenanceState, ctx: StepContext) {
  if (state.companies === null) {
    ctx.message("Procurando as companhias...");
    const page = await loadPage(gamePageUrl("/World/Popmundo.aspx/ChooseCompany"), { signal: ctx.signal });
    const companies = parseCompanies(page.doc);
    if (!companies.length) {
      ctx.log("Este personagem não tem companhias.");
      ctx.message("Nenhuma companhia");
      return { state: { ...state, companies }, done: true };
    }
    ctx.log(`${companies.length} companhia(s): ${companies.map((company) => company.name).join(", ")}`);
    ctx.progress(0, companies.length);
    return { state: { ...state, companies } };
  }

  const company = state.companies[state.next];
  const total = state.companies.length;
  ctx.message(`${company.name} (${state.next + 1}/${total})...`);

  let result: ActionResult;
  try {
    result = await runButtonAction(
      { path: `/World/Popmundo.aspx/Company/Locales/${company.id}`, findButton: findRepairButton },
      ctx.signal,
    );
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
  ctx.log(`${company.name}: ${outcomeText}${result.message ? ` (${result.message})` : ""}`, kind);

  const next: CompanyMaintenanceState = {
    ...state,
    next: state.next + 1,
    repaired: state.repaired + (result.outcome === "done" ? 1 : 0),
    nothing: state.nothing + (result.outcome === "nothing" ? 1 : 0),
    failed: state.failed + (result.outcome === "error" || result.outcome === "uncertain" ? 1 : 0),
  };
  ctx.progress(next.next, total);

  const finished = next.next >= total;
  if (finished) {
    const summary = `Manutenção da companhia: ${next.repaired} reparada(s), ${next.nothing} sem pendência, ${next.failed} com problema.`;
    ctx.message(summary);
    notifySuccess(summary);
  }
  return { state: next, done: finished };
}

export const companyMaintenanceTask = registerRun<CompanyMaintenanceState>({
  id: COMPANY_MAINTENANCE_ID,
  title: "Manutenção da companhia",
  describe: (state) => (state.companies === null ? "listar companhias" : `companhia ${state.next + 1}`),
  step,
});

export const COMPANY_MAINTENANCE_INITIAL: CompanyMaintenanceState = {
  companies: null,
  next: 0,
  repaired: 0,
  nothing: 0,
  failed: 0,
};
