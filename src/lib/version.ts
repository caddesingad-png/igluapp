/** true quando `current` é mais antiga que `min` ("1.9.0" < "1.10.0"). Valor inválido nunca bloqueia. */
export const isOutdated = (current: string, min: unknown): boolean => {
  if (typeof min !== "string" || ![current, min].every((v) => /^\d+(\.\d+)*$/.test(v))) return false;
  const a = current.split(".").map(Number), b = min.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d < 0;
  }
  return false;
};
