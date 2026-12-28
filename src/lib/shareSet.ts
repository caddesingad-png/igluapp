import { Share } from "@capacitor/share";
import { appOrigin, isNative } from "@/lib/native";
import { t } from "@/lib/i18n";

interface ShareOptions {
  id: string;
  name: string;
  toast: (opts: { title: string; description?: string }) => void;
}

export const getSetUrl = (id: string) => `${appOrigin()}/sets/${id}/public`;

export const shareSet = async ({ id, name, toast }: ShareOptions) => {
  const url = getSetUrl(id);
  const data = { title: name, text: t('Veja meu SET "{name}" no IGLU', { name }), url };
  try {
    if (isNative) { await Share.share(data); return; }
    if (navigator.share) { await navigator.share(data); return; }
  } catch (e) {
    if (isNative || (e as Error).name === "AbortError") return; // cancelou
  }
  try {
    await navigator.clipboard.writeText(url);
    toast({ title: t("Link copiado!"), description: url });
  } catch {
    toast({ title: t("Compartilhe este link"), description: url });
  }
};
