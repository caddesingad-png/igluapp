import { adminClient, json } from "./http.ts";

// google/gemini-2.5-flash foi aposentado pelo Google em 01/12/2026.
// Defina o secret AI_MODEL para trocar de modelo sem mexer no código.
const MODELS = [Deno.env.get("AI_MODEL"), "google/gemini-3.5-flash-lite", "google/gemini-2.5-flash"].filter(Boolean) as string[];
const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 5);

/** Devolve uma Response de erro quando a cota do dia acabou; null quando pode seguir. */
export async function checkQuota(userId: string, kind: string): Promise<Response | null> {
  const { data, error } = await adminClient().rpc("consume_ai_quota", {
    p_user_id: userId, p_kind: kind, p_limit: DAILY_LIMIT,
  });
  if (error) {
    console.error("quota check failed", error);
    return json({ error: "Serviço temporariamente indisponível. Tente novamente em instantes." }, 503);
  }
  return data ? null : json({ error: "Você atingiu o limite diário de consultas com IA. Tente novamente amanhã." }, 429);
}

/** Chama o gateway forçando uma ferramenta e devolve os argumentos, ou uma Response de erro. */
export async function callTool(
  messages: unknown[],
  tool: { name: string; description: string; parameters: unknown },
  failMessage: string,
): Promise<Record<string, unknown> | Response> {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) {
    console.error("LOVABLE_API_KEY is not configured");
    return json({ error: failMessage }, 500);
  }
  for (const model of MODELS) {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, messages,
        tools: [{ type: "function", function: tool }],
        tool_choice: { type: "function", function: { name: tool.name } },
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (res.status === 429) return json({ error: "Muitas requisições. Tente novamente em alguns segundos." }, 429);
    if (res.status === 402) {
      console.error("AI credits exhausted");
      return json({ error: "Serviço temporariamente indisponível. Tente novamente em instantes." }, 503);
    }
    if (res.status === 400 || res.status === 404) {
      console.error("AI model rejected, trying next", model, res.status, await res.text());
      continue;
    }
    if (!res.ok) {
      console.error("AI gateway error", model, res.status, await res.text());
      return json({ error: failMessage }, 502);
    }
    const args = (await res.json()).choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    if (!args) return json({ error: failMessage }, 422);
    try {
      return JSON.parse(args);
    } catch {
      return json({ error: failMessage }, 422);
    }
  }
  return json({ error: failMessage }, 502);
}
