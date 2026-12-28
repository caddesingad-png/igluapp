// Agenda a exclusão definitiva da conta. O acesso e o conteúdo público somem na hora;
// a função `purge-accounts` apaga tudo ao fim do prazo.
import { adminClient, corsHeaders, getCaller, json } from "../_shared/http.ts";

// Mesmo prazo informado na Política de Privacidade.
const RETENTION_DAYS = 30;
const FAIL = "Falha ao excluir conta. Tente novamente.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: "Unauthorized" }, 401);
    const admin = adminClient();
    const scheduledFor = new Date(Date.now() + RETENTION_DAYS * 86_400_000).toISOString();

    const { data, error } = await admin.from("profiles")
      .update({ deletion_scheduled_at: scheduledFor }).eq("user_id", caller.id).select("user_id");
    if (error || !data?.length) {
      console.error("schedule deletion failed:", error ?? "profile not found");
      return json({ error: FAIL }, 500);
    }

    // Bloqueia novos logins no servidor (antes o bloqueio existia só na tela do app).
    const { error: banErr } = await admin.auth.admin.updateUserById(caller.id, { ban_duration: `${(RETENTION_DAYS + 5) * 24}h` });
    if (banErr) console.error("ban failed (non-fatal):", banErr);
    // signOut recebe o token de acesso, não o id da usuária.
    const { error: outErr } = await admin.auth.admin.signOut(caller.token, "global");
    if (outErr) console.error("signOut failed (non-fatal):", outErr);

    return json({ success: true, scheduled_for: scheduledFor, retention_days: RETENTION_DAYS });
  } catch (err) {
    console.error("delete-account error:", err);
    return json({ error: FAIL }, 500);
  }
});
