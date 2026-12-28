import { describe, expect, it } from "vitest";
import { parseDay, toDay } from "@/lib/dates";
import { categoryFromTags, normalizeCategory } from "@/lib/categories";
import { guessCurrency } from "@/lib/currency";
import { isOutdated } from "@/lib/version";
import { scorePassword } from "@/lib/passwordStrength";

describe("datas", () => {
  it("o dia 1º não cai no mês anterior", () => {
    expect(parseDay("2026-12-01").getMonth()).toBe(11);
    expect(parseDay("2026-12-01").getDate()).toBe(1);
  });
  it("à noite no Brasil ainda é hoje", () => {
    expect(toDay(new Date(2026, 11, 28, 23, 30))).toBe("2026-12-28");
  });
});

describe("categorias", () => {
  it("o leitor de código de barras devolve categorias que existem no formulário", () => {
    expect(categoryFromTags(["en:makeup", "en:lipsticks"])).toBe("Batom");
    expect(categoryFromTags(["en:mascaras"])).toBe("Máscara");
    expect(categoryFromTags(["en:foundations"])).toBe("Base");
    expect(categoryFromTags([])).toBe("Outro");
  });
  it("converte as antigas em inglês", () => expect(normalizeCategory("Setting Spray")).toBe("Fixador"));
});

it("moeda pela região do aparelho", () => {
  expect(guessCurrency("pt-BR")).toBe("BRL");
  expect(guessCurrency("pt-PT")).toBe("EUR");
  expect(guessCurrency("en-GB")).toBe("GBP");
  expect(guessCurrency("en")).toBe("USD");
});

it("senha curta é sempre muito fraca", () => expect(scorePassword("Ab1!xyz")).toBe(0));

it("aviso de atualização compara versões por número e nunca bloqueia por engano", () => {
  expect(isOutdated("1.9.0", "1.10.0")).toBe(true);
  expect(isOutdated("1.0.0", "1.0.0")).toBe(false);
  expect(isOutdated("2.0", "1.9.9")).toBe(false);
  expect(isOutdated("1.0.0", undefined)).toBe(false);
  expect(isOutdated("1.0.0", "abc")).toBe(false);
});
