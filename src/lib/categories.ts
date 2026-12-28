import type { ElementType } from "react";
import { Droplets, Eye, FlaskConical, Heart, Layers, Palette, Sparkles, Star, Sun, Wand2, Wind } from "lucide-react";
import { t } from "@/lib/i18n";

/** Valores gravados no banco (sempre em português). Na tela, use categoryLabel. */
export const CATEGORIES = [
  "Base", "Batom", "Sombra", "Blush", "Máscara", "Corretivo",
  "Iluminador", "Contorno", "Primer", "Fixador", "Outro",
] as const;

const ICONS: Record<string, ElementType> = {
  Base: Layers, Batom: Heart, Sombra: Eye, Blush: Sparkles, Máscara: Wand2, Corretivo: FlaskConical,
  Iluminador: Sun, Contorno: Palette, Primer: Droplets, Fixador: Wind, Outro: Star,
};

/** Versões antigas gravavam em inglês. */
const LEGACY: Record<string, string> = {
  Foundation: "Base", Lipstick: "Batom", Eyeshadow: "Sombra", Mascara: "Máscara", Concealer: "Corretivo",
  Highlighter: "Iluminador", Contour: "Contorno", "Setting Spray": "Fixador", Other: "Outro",
};

export const normalizeCategory = (c?: string | null) => (c && LEGACY[c]) || c || "Outro";
export const categoryLabel = (c?: string | null) => t(normalizeCategory(c));
export const categoryIcon = (c?: string | null): ElementType => ICONS[normalizeCategory(c)] ?? Star;

/** Tags do Open Beauty Facts, ex.: "en:lipsticks". A ordem importa: do mais específico ao mais genérico. */
const TAGS: [RegExp, string][] = [
  [/mascara/, "Máscara"], [/lipstick|lip-|lips/, "Batom"], [/eye-?shadow/, "Sombra"], [/concealer/, "Corretivo"],
  [/blush/, "Blush"], [/highlight|illuminat/, "Iluminador"], [/contour|bronz/, "Contorno"], [/primer/, "Primer"],
  [/setting|fixing/, "Fixador"], [/foundation|bb-cream|cc-cream/, "Base"],
];
export const categoryFromTags = (tags: string[] = []): string => {
  const joined = tags.join(" ").toLowerCase();
  return TAGS.find(([re]) => re.test(joined))?.[1] ?? "Outro";
};
