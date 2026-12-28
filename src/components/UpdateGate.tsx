import { useEffect, useState } from "react";
import { App } from "@capacitor/app";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { Button } from "@/components/ui/button";
import { hideSplash, isNative, PUBLIC_APP_URL } from "@/lib/native";
import { isOutdated } from "@/lib/version";
import { t } from "@/lib/i18n";

/**
 * Pede atualização quando a versão instalada é menor que `minVersion` em public/app-config.json.
 * Para ligar: publique a versão nova na loja, depois aumente minVersion e publique o site.
 */
const UpdateGate = () => {
  const [storeUrl, setStoreUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isNative) return;
    const check = async () => {
      try {
        const [{ version }, res] = await Promise.all([
          App.getInfo(),
          CapacitorHttp.get({ url: `${PUBLIC_APP_URL}/app-config.json?t=${Date.now()}`, connectTimeout: 8000, readTimeout: 8000 }),
        ]);
        const config = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
        const url = Capacitor.getPlatform() === "ios" ? config.iosUrl : config.androidUrl;
        setStoreUrl(url && isOutdated(version, config.minVersion) ? url : null);
      } catch {
        // Sem rede ou arquivo inválido: nunca impede o uso.
      }
    };
    void check();
    const listener = App.addListener("resume", check);
    return () => { void listener.then((l) => l.remove()); };
  }, []);

  useEffect(() => { if (storeUrl) hideSplash(); }, [storeUrl]);

  if (!storeUrl) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="update-title" className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-4 text-center bg-background screen-pad">
      <h1 id="update-title" className="font-display text-[22px] text-foreground">{t("Atualize o IGLU")}</h1>
      <p className="font-body text-[14px] text-muted-foreground max-w-xs">
        {t("Esta versão não é mais compatível. Atualize para continuar. Seus dados estão salvos na sua conta.")}
      </p>
      <Button onClick={() => window.open(storeUrl, "_blank")}>{t("Atualizar agora")}</Button>
    </div>
  );
};

export default UpdateGate;
