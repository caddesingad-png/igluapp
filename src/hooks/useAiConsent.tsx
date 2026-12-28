import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ConfirmDialog from "@/components/ConfirmDialog";
import { t } from "@/lib/i18n";

const KEY = "iglu-ai-consent";

/**
 * Pede autorização antes do primeiro envio de dados à IA (Apple 5.1.2(i), LGPD e GDPR).
 * Uso: const { askConsent, consentDialog } = useAiConsent(); if (!(await askConsent())) return;
 */
export const useAiConsent = () => {
  const [open, setOpen] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const finish = useCallback((ok: boolean) => {
    if (ok) localStorage.setItem(KEY, new Date().toISOString());
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(false);
  }, []);

  const askConsent = useCallback((): Promise<boolean> => {
    if (localStorage.getItem(KEY)) return Promise.resolve(true);
    setOpen(true);
    return new Promise((resolve) => { resolver.current = resolve; });
  }, []);

  const consentDialog = (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => { if (!o) finish(false); }}
      title={t("Usar inteligência artificial?")}
      description={
        <>
          {t("Para identificar produtos e gerar reviews, enviamos ao Google Gemini a foto do produto e, nas reviews, a lista de nomes, marcas, categorias e preços da sua coleção. Seu nome e e-mail não são enviados.")}{" "}
          <Link to="/privacidade" className="underline">{t("Política de Privacidade")}</Link>
        </>
      }
      confirmLabel={t("Permitir")}
      onConfirm={() => finish(true)}
    />
  );
  return { askConsent, consentDialog };
};
