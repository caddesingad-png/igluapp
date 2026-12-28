/** Cópia local para abrir rápido e funcionar sem internet. Os dados novos sempre vêm em seguida da rede. */
const PREFIX = "cache:";

export function getCached<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw).data as T) : null;
  } catch {
    return null;
  }
}

export function setCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {
    // sem espaço: segue sem cache
  }
}

/** Limpa tudo o que é pessoal ao sair, para a próxima pessoa no aparelho não ver nada. */
export async function clearPrivateData(): Promise<void> {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX) || k === "iglu-currency").forEach((k) => localStorage.removeItem(k));
  } catch { /* armazenamento bloqueado */ }
  if ("caches" in window) await caches.delete("supabase-api").catch(() => false);
}
