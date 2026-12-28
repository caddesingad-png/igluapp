import { locale } from "@/lib/i18n";

/**
 * "2026-12-01" lido com new Date() é meia-noite em UTC: nas Américas vira 30 de novembro.
 * Sempre use parseDay para colunas do tipo `date`.
 */
export const parseDay = (day: string): Date => {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Dia local no formato do banco (toISOString() devolveria o dia seguinte à noite no Brasil). */
export const toDay = (date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const formatDay = (day: string | Date, opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" }) =>
  (typeof day === "string" ? parseDay(day) : day).toLocaleDateString(locale, opts);
