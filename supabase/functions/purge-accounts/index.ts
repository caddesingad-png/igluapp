// Apaga de vez as contas cujo prazo de exclusão venceu. Chamada de hora em hora pelo pg_cron.
import { adminClient, json } from "../_shared/http.ts";

const BUCKET = "product-photos";
const BATCH = 20;

// verify_jwt=true no config.toml já validou a assinatura; aqui conferimos só o papel.
const isServiceRole = (req: Request): boolean => {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  if (token && token === Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) return true;
  try {
    const payload = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    return JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="))).role === "service_role";
  } catch {
    return false;
  }
};

Deno.serve(async (req) => {
  if (!isServiceRole(req)) return json({ error: "Forbidden" }, 403);
  const admin = adminClient();
  const { data: victims, error } = await admin.from("profiles").select("user_id")
    .lte("deletion_scheduled_at", new Date().toISOString()).limit(BATCH);
  if (error) {
    console.error("could not list accounts", error);
    return json({ error: "list failed" }, 500);
  }

  let purged = 0, failed = 0;
  for (const { user_id } of victims ?? []) {
    try {
      for (const folder of [user_id, `avatars/${user_id}`, `sets/${user_id}`]) {
        for (;;) {
          const { data: files, error: listErr } = await admin.storage.from(BUCKET).list(folder, { limit: 1000 });
          if (listErr) throw listErr;
          if (!files?.length) break;
          const { data: gone, error: rmErr } = await admin.storage.from(BUCKET).remove(files.map((f) => `${folder}/${f.name}`));
          if (rmErr) throw rmErr;
          if (!gone?.length) throw new Error(`nothing removed from ${folder}`);
        }
      }
      await admin.storage.from(BUCKET).remove([`avatars/${user_id}.jpg`]); // caminho antigo
      const { data: u } = await admin.auth.admin.getUserById(user_id);
      if (u?.user?.email) await admin.from("email_send_log").delete().eq("recipient_email", u.user.email);
      const { error: delErr } = await admin.auth.admin.deleteUser(user_id); // o resto sai em cascata
      if (delErr) throw delErr;
      purged++;
    } catch (e) {
      failed++; // continua com as próximas e tenta esta de novo na próxima hora
      console.error("purge failed", user_id, e);
    }
  }
  return json({ purged, failed });
});
