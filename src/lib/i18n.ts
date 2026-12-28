import en from "@/i18n/en";
import pt from "@/i18n/pt";

/**
 * Tradução por chave em português: t("Salvar") devolve "Salvar" ou "Save".
 * Para um novo idioma: crie src/i18n/<codigo>.ts igual ao en.ts e registre em DICTS e LANGUAGES.
 * O teste src/test/i18n.test.ts avisa quando falta tradução.
 */
export type Language = "pt" | "en";
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "pt", label: "Português" },
  { value: "en", label: "English" },
];
const DICTS: Record<Language, Record<string, string>> = { pt, en };
const KEY = "iglu-language";

const detect = (): Language => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && saved in DICTS) return saved as Language;
  } catch { /* armazenamento bloqueado */ }
  return (navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en";
};

export const language: Language = detect();

/** Locale para datas e números: respeita a região do aparelho quando o idioma é o mesmo. */
export const locale: string =
  (navigator.languages ?? [navigator.language]).find((l) => l?.toLowerCase().startsWith(language)) ??
  (language === "pt" ? "pt-BR" : "en-US");

export const t = (key: string, vars?: Record<string, string | number>): string => {
  let text = DICTS[language][key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  return text;
};

/** Singular/plural: tn(n, "{n} produto", "{n} produtos") */
export const tn = (n: number, one: string, many: string) => t(n === 1 ? one : many, { n });

/** Recarrega o app porque textos constantes são resolvidos na abertura. */
export const setLanguage = (l: Language) => {
  localStorage.setItem(KEY, l);
  window.location.reload();
};
