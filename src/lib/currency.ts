import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { locale } from "@/lib/i18n";

export const CURRENCIES = [
  "BRL", "USD", "EUR", "GBP", "ARS", "AUD", "CAD", "CHF", "CLP", "CNY", "COP", "DKK",
  "INR", "JPY", "KRW", "MXN", "NOK", "NZD", "PEN", "PLN", "SEK", "TRY", "UYU", "ZAR",
];
const KEY = "iglu-currency";
const EURO = "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK".split(" ");
const BY_REGION: Record<string, string> = {
  BR: "BRL", US: "USD", GB: "GBP", AR: "ARS", AU: "AUD", CA: "CAD", CH: "CHF", CL: "CLP", CN: "CNY", CO: "COP",
  DK: "DKK", IN: "INR", JP: "JPY", KR: "KRW", MX: "MXN", NO: "NOK", NZ: "NZD", PE: "PEN", PL: "PLN", SE: "SEK",
  TR: "TRY", UY: "UYU", ZA: "ZAR",
};

export const guessCurrency = (loc = navigator.language): string => {
  const region = loc.split("-").find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p))?.toUpperCase();
  if (region && EURO.includes(region)) return "EUR";
  return (region && BY_REGION[region]) || (loc.toLowerCase().startsWith("pt") ? "BRL" : "USD");
};

let current = (() => {
  try { return localStorage.getItem(KEY) || guessCurrency(); } catch { return guessCurrency(); }
})();
const listeners = new Set<() => void>();
const apply = (c: string) => {
  current = c;
  try { localStorage.setItem(KEY, c); } catch { /* armazenamento bloqueado */ }
  listeners.forEach((l) => l());
};

export const getCurrency = () => current;
export const useCurrency = () =>
  useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, getCurrency);

/** Carrega a moeda da conta. Conta nova sem moeda grava a da região do aparelho. */
export const loadCurrency = async (userId: string) => {
  const { data, error } = await supabase.from("profiles").select("currency" as any).eq("user_id", userId).maybeSingle();
  if (error) {
    // Coluna ainda não existe (migração pendente): mantém o comportamento antigo, em reais.
    if (error.code === "42703") apply("BRL");
    return;
  }
  const saved = (data as any)?.currency as string | null | undefined;
  if (saved) apply(saved);
  else if (data) await saveCurrency(userId, guessCurrency());
};

export const saveCurrency = async (userId: string, currency: string) => {
  const { error } = await supabase.from("profiles").update({ currency } as any).eq("user_id", userId);
  if (error) throw error;
  apply(currency);
};

export const formatMoney = (value: number | string, opts: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: current, ...opts }).format(Number(value) || 0);

/** Eixos de gráfico: sem centavos e abreviado. */
export const formatMoneyShort = (value: number) =>
  formatMoney(value, { notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 });
