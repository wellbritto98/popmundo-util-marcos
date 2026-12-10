/**
 * Registro das tarefas longas dos módulos (veja `src/lib/run.ts`).
 *
 * `main.tsx` importa este arquivo antes de chamar `resumeRun()`: uma execução só continua
 * depois de um recarregamento se a tarefa dela estiver registrada aqui. Ao converter um
 * módulo com tarefa, importe a definição dele abaixo (o `registerRun` roda na importação).
 */

import "./band/maintenance-task";
import "./company/maintenance-task";
import "./shows/capture-task";
import "./travel/travel-task";
