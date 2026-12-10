import { createMemoryRouter } from "react-router";
import { scopedId } from "@/script";
import { routes } from "./routes";

/**
 * Roteador do app, em memória: o histórico de páginas fica num array dentro do script
 * e nunca toca `window.history` nem a URL. A navegação do site (e o Voltar do navegador)
 * segue intacta, e cada script feito com o template tem o seu próprio roteador.
 *
 * O site recarrega a página inteira a cada clique, o que zeraria um roteador só em
 * memória. Por isso a rota atual é salva no sessionStorage (chave com o SCRIPT_ID) e
 * restaurada quando o roteador é criado.
 */

type AppRouter = ReturnType<typeof createMemoryRouter>;

const STORAGE_KEY = scopedId("route");

let router: AppRouter | null = null;

function readSavedPath(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function savePath(path: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, path);
  } catch {
    // sessionStorage indisponível: a rota só não sobrevive ao próximo carregamento.
  }
}

/**
 * Devolve o roteador do app, criando-o na primeira chamada.
 *
 * Crie só quando o usuário abrir o painel, nunca ao montar o script: criar o roteador
 * roda os loaders da rota restaurada, e um loader pode fazer requisição ao servidor.
 */
export function getAppRouter(): AppRouter {
  if (router) return router;

  // A rota salva entra depois do início, para o Voltar do app levar à página inicial.
  const saved = readSavedPath();
  const initialEntries = saved && saved !== "/" ? ["/", saved] : ["/"];

  router = createMemoryRouter(routes, { initialEntries, initialIndex: initialEntries.length - 1 });
  router.subscribe((state) => {
    const { pathname, search, hash } = state.location;
    savePath(pathname + search + hash);
  });
  return router;
}
