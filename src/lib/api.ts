import { supabase } from "@/integrations/supabase/client";
import { t } from "@/lib/i18n";

/** Transforma qualquer erro em um texto que a usuária entende. */
export const errorMessage = (err: unknown, fallback = "Algo deu errado. Tente novamente."): string => {
  const msg = String((err as any)?.message ?? "");
  const low = msg.toLowerCase();
  if (msg.includes("OBJECTIONABLE_CONTENT")) return t("Esse texto contém termos não permitidos em conteúdo público.");
  if (/load failed|failed to fetch|networkerror|network request failed|failed to send a request/.test(low))
    return t("Serviço temporariamente indisponível. Verifique sua conexão e tente novamente em instantes.");
  return t(fallback);
};

/** Chama uma Edge Function e devolve a mensagem de erro real (o SDK só diz "non-2xx status code"). */
export const invokeFunction = async <T>(name: string, body: Record<string, unknown>): Promise<T> => {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const payload = await (error as any).context?.json?.().catch(() => null);
    throw new Error(payload?.error ? t(payload.error) : errorMessage(error));
  }
  if ((data as any)?.error) throw new Error(t((data as any).error));
  return data as T;
};

export interface PublicSetProduct {
  set_id: string; product_id: string; name: string; brand: string; category: string; photo_url: string | null;
}
/** Produtos de SETs públicos: a tabela products é privada, então passa por uma função que só expõe o necessário. */
export const fetchSetProducts = async (setIds: string[]): Promise<PublicSetProduct[]> => {
  if (!setIds.length) return [];
  const { data, error } = await (supabase.rpc as any)("get_public_set_products", { p_set_ids: setIds });
  if (error) { console.error("get_public_set_products", error); return []; }
  return data ?? [];
};

const BUCKET = "product-photos";
/** Apaga do Storage uma foto que deixou de ser usada. Falhas não atrapalham a usuária. */
export const removePhoto = async (url?: string | null) => {
  const path = url?.split(`/object/public/${BUCKET}/`)[1]?.split("?")[0];
  if (path) await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]).catch(() => {});
};

export const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve((r.result as string).split(",")[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
