import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import App from "./App.tsx";
import { applyPlatformAttr } from "./hooks/usePlatform";
import { language, locale } from "./lib/i18n";
import { initNative, isNative } from "./lib/native";
import "./index.css";

document.documentElement.lang = language === "pt" ? "pt-BR" : locale;
applyPlatformAttr();
initNative();

// Após uma atualização do site, abas abertas pedem arquivos que não existem mais: recarrega uma vez.
window.addEventListener("vite:preloadError", (e) => {
  const last = Number(sessionStorage.getItem("iglu-reload") ?? 0);
  if (Date.now() - last < 10_000) return;
  e.preventDefault();
  sessionStorage.setItem("iglu-reload", String(Date.now()));
  window.location.reload();
});

// Service worker só no site. No app das lojas ele serviria a versão antiga depois de cada atualização.
if (!isNative && import.meta.env.PROD) {
  void import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true }));
}

createRoot(document.getElementById("root")!).render(<App />);
