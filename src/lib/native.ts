import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";

export const isNative = Capacitor.isNativePlatform();

/** Endereço público do app. No celular a origem é capacitor://localhost, que não serve para links. */
export const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL || "https://igluapp.lovable.app").replace(/\/$/, "");

export const appOrigin = (): string => {
  const { origin } = window.location;
  const isPreview = origin.includes("id-preview--") || origin.includes("lovableproject.com");
  return isNative || isPreview ? PUBLIC_APP_URL : origin;
};

export const initNative = () => {
  if (!isNative) return;
  // Botão "voltar" do Android: volta uma tela e, na raiz, minimiza em vez de fechar.
  App.addListener("backButton", ({ canGoBack }) => {
    // Painéis próprios fecham com o clique marcado por data-overlay; os do Radix, com Escape.
    const sheet = [...document.querySelectorAll<HTMLElement>("[data-overlay]")].pop();
    if (sheet) { sheet.click(); return; }
    const overlay = document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
    if (overlay) {
      overlay.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    if (canGoBack && !["/library", "/auth"].includes(window.location.pathname)) window.history.back();
    else App.minimizeApp();
  });
};

export const hideSplash = () => { if (isNative) SplashScreen.hide(); };
