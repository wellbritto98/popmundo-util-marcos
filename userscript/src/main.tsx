import { createRoot } from "react-dom/client";
import globalsStyle from "./globals.css?style";
import App from "./App";
import { ShadowRootProvider } from "./lib/shadow-root";
import { registerCssProperties } from "./lib/register-css-properties";
import { log } from "./utils";
import { scopedId } from "./script";
import { isDarkSkin } from "./popmundo/utils";

// Id único por script: dois scripts do mesmo template montam cada um o seu host.
const HOST_ID = scopedId("host");

function mount() {
  if (document.getElementById(HOST_ID)) return;

  // O host fica no DOM da página; o CSS do app vive só dentro do shadow root.
  const host = document.createElement("div");
  host.id = HOST_ID;
  document.body.append(host);

  const shadowRoot = host.attachShadow({ mode: "open" });
  shadowRoot.append(globalsStyle);
  registerCssProperties(globalsStyle);

  const container = document.createElement("div");
  container.id = "app";
  // Segue a skin do jogo: skin escura liga o tema dark do shadcn.
  if (isDarkSkin()) container.classList.add("dark");
  shadowRoot.append(container);

  createRoot(container).render(
    <ShadowRootProvider shadowRoot={shadowRoot} portalContainer={container}>
      <App />
    </ShadowRootProvider>,
  );

  log("montado");
}

mount();
