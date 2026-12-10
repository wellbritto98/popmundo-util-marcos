/**
 * Motor de execução: roda uma tarefa longa em passos e sobrevive ao recarregamento da página.
 *
 * O Popmundo recarrega a página a cada clique no jogo, o que desmonta o app e mata qualquer
 * laço em andamento. Por isso uma tarefa (capturar shows, reparar companhias, interagir...)
 * é escrita como uma sequência de passos sobre um estado serializável:
 *
 * - o estado fica no `sessionStorage` da aba e é gravado depois de cada passo;
 * - ao montar, `resumeRun()` continua a execução que o jogador iniciou nesta aba;
 * - só existe uma execução por vez (em todo o script), e o Parar vale em qualquer passo.
 *
 * **Passo interrompido.** Antes de rodar um passo, o motor grava o nome dele em `inFlight`;
 * depois, apaga. Se a página recarregou no meio, o passo é chamado de novo com
 * `ctx.interrupted = true`: ele não sabe se o POST que estava enviando chegou ao servidor, então
 * deve reler a página e decidir a partir dela, nunca reenviar às cegas.
 *
 * **Uma aba só.** Abrir um link em nova aba copia o `sessionStorage`. Um Web Lock por origem
 * garante que só uma aba roda; a cópia na outra aba é marcada como parada.
 */

import { useSyncExternalStore } from "react";
import { SessionLostError } from "@/popmundo/utils";
import { scopedId } from "@/script";
import { log as consoleLog } from "@/utils";

export type RunStatus = "running" | "done" | "stopped" | "error";
export type RunLogKind = "info" | "success" | "error";

export interface RunLogEntry {
  at: number;
  kind: RunLogKind;
  text: string;
}

export interface RunRecord<S = unknown> {
  /** Id do módulo dono da execução (o `id` da `RunDefinition`). */
  module: string;
  title: string;
  status: RunStatus;
  state: S;
  progress: { done: number; total: number } | null;
  /** Linha de status atual ("Companhia 2/5..."). */
  message: string;
  log: RunLogEntry[];
  startedAt: number;
  updatedAt: number;
  /** Passo em andamento; sobra preenchido quando a página recarregou no meio dele. */
  inFlight: string | null;
}

export interface StepContext {
  /**
   * Abortado quando o jogador para a execução, quando o passo passa do tempo máximo ou dá erro.
   * Passe para os helpers de requisição (`loadPage(url, { signal })`, `clickButton(..., { signal })`):
   * depois de abortado, eles não enviam mais nada.
   */
  signal: AbortSignal;
  /** O passo anterior foi cortado por um recarregamento: releia a página antes de agir. */
  interrupted: boolean;
  log(text: string, kind?: RunLogKind): void;
  progress(done: number, total: number): void;
  message(text: string): void;
}

export interface StepResult<S> {
  state: S;
  /** `true` encerra a execução com sucesso. */
  done?: boolean;
}

export interface RunDefinition<S> {
  /** Id único, igual ao do módulo. */
  id: string;
  title: string;
  /** Nome curto do próximo passo, gravado em `inFlight` enquanto ele roda. */
  describe?(state: S): string;
  step(state: S, ctx: StepContext): Promise<StepResult<S>>;
  /** Tempo máximo de um passo, em ms (padrão 60 s). */
  stepTimeoutMs?: number;
}

const STORAGE_KEY = scopedId("run");
const LOCK_NAME = scopedId("run-lock");
const MAX_LOG = 300;
const DEFAULT_STEP_TIMEOUT = 60_000;

const definitions = new Map<string, RunDefinition<any>>();
const listeners = new Set<() => void>();
let current: RunRecord | null = load();
let controller: AbortController | null = null;

function load(): RunRecord | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as RunRecord) : null;
  } catch {
    return null;
  }
}

function commit(next: RunRecord | null): void {
  current = next ? { ...next, updatedAt: Date.now() } : null;
  try {
    if (current) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sem sessionStorage a execução só não sobrevive ao recarregamento.
  }
  for (const listener of listeners) listener();
}

function update(patch: Partial<RunRecord>): void {
  if (current) commit({ ...current, ...patch });
}

function appendLog(text: string, kind: RunLogKind = "info"): void {
  if (!current) return;
  const log = [...current.log, { at: Date.now(), kind, text }].slice(-MAX_LOG);
  commit({ ...current, log });
}

/** Registra uma tarefa. Os módulos registram as suas ao serem importados. */
export function registerRun<S>(definition: RunDefinition<S>): RunDefinition<S> {
  definitions.set(definition.id, definition);
  return definition;
}

export function getRun(): RunRecord | null {
  return current;
}

export function isRunning(): boolean {
  return current?.status === "running";
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Passo demorou mais de ${Math.round(ms / 1000)} s`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function loop(definition: RunDefinition<unknown>): Promise<void> {
  controller = new AbortController();
  const { signal } = controller;

  while (current?.status === "running" && !signal.aborted) {
    const interrupted = current.inFlight !== null;
    update({ inFlight: definition.describe?.(current.state) ?? "passo" });

    // Cada passo tem o seu sinal: abortado pelo Parar, pelo tempo máximo ou por um erro.
    // Os helpers de requisição recebem esse sinal e não enviam nada depois de abortado.
    const step = new AbortController();
    const onStop = () => step.abort();
    signal.addEventListener("abort", onStop);

    // Depois de abortado, o passo pode continuar chamando o ctx: ignora.
    const live = <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => {
      if (!step.signal.aborted) fn(...args);
    };
    const ctx: StepContext = {
      signal: step.signal,
      interrupted,
      log: live(appendLog),
      progress: live((done: number, total: number) => update({ progress: { done, total } })),
      message: live((text: string) => update({ message: text })),
    };

    try {
      const result = await withTimeout(
        definition.step(current.state, ctx),
        definition.stepTimeoutMs ?? DEFAULT_STEP_TIMEOUT,
      );
      // Parado durante o passo: descarta o resultado, o status já é "stopped".
      if (signal.aborted || current?.status !== "running") break;
      update({ state: result.state, inFlight: null });
      if (result.done) update({ status: "done" });
    } catch (error) {
      step.abort();
      if (signal.aborted) break;
      const text =
        error instanceof SessionLostError
          ? "A sessão do jogo caiu. Entre de novo e inicie outra vez."
          : `Erro: ${error instanceof Error ? error.message : String(error)}`;
      consoleLog("execução falhou", error);
      appendLog(text, "error");
      update({ status: "error", message: text, inFlight: null });
    } finally {
      signal.removeEventListener("abort", onStop);
    }
  }
  controller = null;
}

/** Roda o laço segurando o lock da origem. Sem lock disponível, outra aba está rodando. */
function runWithLock(definition: RunDefinition<unknown>): void {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks) {
    void loop(definition);
    return;
  }
  void locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
    if (!lock) {
      update({ status: "stopped", inFlight: null, message: "Esta execução continua em outra aba." });
      return;
    }
    await loop(definition);
  });
}

/** Inicia uma execução. Rejeita se já houver uma rodando. */
export function startRun<S>(definition: RunDefinition<S>, initialState: S, message = "Iniciando..."): void {
  if (isRunning()) throw new Error(`Já existe uma execução em andamento: ${current?.title}`);
  registerRun(definition);
  const now = Date.now();
  commit({
    module: definition.id,
    title: definition.title,
    status: "running",
    state: initialState,
    progress: null,
    message,
    log: [],
    startedAt: now,
    updatedAt: now,
    inFlight: null,
  });
  runWithLock(definition as RunDefinition<unknown>);
}

/** Para a execução atual. O passo em andamento termina, mas o resultado dele é descartado. */
export function stopRun(message = "Parado pelo jogador."): void {
  if (!isRunning()) return;
  controller?.abort();
  appendLog(message);
  update({ status: "stopped", message, inFlight: null });
}

/** Esquece a execução terminada (ou parada), liberando o painel para outra. */
export function clearRun(): void {
  if (!isRunning()) commit(null);
}

/**
 * Continua a execução desta aba depois de um recarregamento. Chame uma vez ao montar o app,
 * depois de importar os módulos (que registram as tarefas).
 */
export function resumeRun(): void {
  if (!current || current.status !== "running" || controller) return;
  const definition = definitions.get(current.module);
  if (!definition) {
    update({ status: "error", inFlight: null, message: "Tarefa desconhecida; execução descartada." });
    return;
  }
  if (current.inFlight) appendLog(`Página recarregou durante "${current.inFlight}"; relendo antes de continuar.`);
  runWithLock(definition);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Execução atual (ou `null`), atualizada a cada mudança. */
export function useRun(): RunRecord | null {
  return useSyncExternalStore(subscribe, getRun);
}
