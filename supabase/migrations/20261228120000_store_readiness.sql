-- ============================================================================
-- IGLU — correções de segurança, privacidade e requisitos das lojas
-- Pode ser executada mais de uma vez sem efeito colateral.
-- ============================================================================

-- ── 0. Colunas novas ────────────────────────────────────────────────────────
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS currency text;
DO $$ BEGIN
  ALTER TABLE public.profiles ADD CONSTRAINT profiles_currency_iso CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$');
  -- Tudo o que foi cadastrado até hoje era exibido em reais. Só roda na 1ª vez.
  UPDATE public.profiles SET currency = 'BRL' WHERE currency IS NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.sets ADD COLUMN IF NOT EXISTS hidden_at timestamptz; -- moderação

-- ── 1. Bloqueio de usuárias e denúncias (Apple 1.2 / Google Play UGC) ───────
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON public.user_blocks (blocked_id);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_blocks FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.user_blocks TO authenticated;
GRANT ALL ON public.user_blocks TO service_role;
DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks" ON public.user_blocks FOR ALL TO authenticated
  USING (auth.uid() = blocker_id) WITH CHECK (auth.uid() = blocker_id);

CREATE TABLE IF NOT EXISTS public.content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('set', 'user', 'ai')),
  target_id uuid,
  reason text NOT NULL CHECK (reason IN ('spam', 'offensive', 'sexual', 'harassment', 'copyright', 'incorrect', 'other')),
  details text CHECK (char_length(details) <= 2000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'actioned', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS idx_content_reports_open ON public.content_reports (created_at) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_content_reports_target ON public.content_reports (target_type, target_id);
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_reports FROM anon, authenticated;
GRANT INSERT (reporter_id, target_type, target_id, reason, details) ON public.content_reports TO authenticated;
GRANT ALL ON public.content_reports TO service_role;
DROP POLICY IF EXISTS "Users can file reports" ON public.content_reports;
CREATE POLICY "Users can file reports" ON public.content_reports FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

-- 3 denúncias de pessoas diferentes ocultam o SET até alguém da equipe revisar.
CREATE OR REPLACE FUNCTION public.auto_hide_reported_set() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.target_type = 'set' AND (
    SELECT count(DISTINCT reporter_id) FROM public.content_reports
    WHERE target_type = 'set' AND target_id = NEW.target_id AND status = 'open'
  ) >= 3 THEN
    UPDATE public.sets SET hidden_at = now() WHERE id = NEW.target_id AND hidden_at IS NULL;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS auto_hide_reported_set ON public.content_reports;
CREATE TRIGGER auto_hide_reported_set AFTER INSERT ON public.content_reports
  FOR EACH ROW EXECUTE FUNCTION public.auto_hide_reported_set();

-- Bloquear alguém desfaz os follows dos dois lados.
CREATE OR REPLACE FUNCTION public.unfollow_on_block() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.user_follows
  WHERE (follower_id = NEW.blocker_id AND following_id = NEW.blocked_id)
     OR (follower_id = NEW.blocked_id AND following_id = NEW.blocker_id);
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS unfollow_on_block ON public.user_blocks;
CREATE TRIGGER unfollow_on_block AFTER INSERT ON public.user_blocks
  FOR EACH ROW EXECUTE FUNCTION public.unfollow_on_block();

-- ── 2. Filtro de termos ofensivos no conteúdo público ───────────────────────
-- Lista inicial mínima. Acrescente termos: INSERT INTO moderation_terms VALUES ('termo');
CREATE TABLE IF NOT EXISTS public.moderation_terms (
  term text PRIMARY KEY CHECK (term = lower(term) AND term ~ '^[[:alnum:] ]+$')
);
ALTER TABLE public.moderation_terms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.moderation_terms FROM anon, authenticated;
GRANT ALL ON public.moderation_terms TO service_role;
INSERT INTO public.moderation_terms (term) VALUES
  ('porn'), ('porno'), ('pornografia'), ('pornography'), ('onlyfans'), ('xvideos'), ('pornhub'),
  ('nazista'), ('nazi'), ('hitler'), ('estupro'), ('rape'), ('pedofilia'), ('pedophilia')
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_objectionable(txt text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.moderation_terms WHERE lower(coalesce(txt, '')) ~ ('\m' || term || '\M'))
$$;
REVOKE ALL ON FUNCTION public.is_objectionable(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.reject_objectionable() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE txt text;
BEGIN
  IF TG_TABLE_NAME = 'sets' THEN
    IF NEW.is_public THEN txt := concat_ws(' ', NEW.name, NEW.occasion); END IF;
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    txt := concat_ws(' ', NEW.display_name, NEW.bio);
  ELSE
    txt := NEW.note;
  END IF;
  IF public.is_objectionable(txt) THEN
    RAISE EXCEPTION 'OBJECTIONABLE_CONTENT' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS reject_objectionable ON public.sets;
CREATE TRIGGER reject_objectionable BEFORE INSERT OR UPDATE OF name, occasion, is_public ON public.sets
  FOR EACH ROW EXECUTE FUNCTION public.reject_objectionable();
DROP TRIGGER IF EXISTS reject_objectionable ON public.set_layers;
CREATE TRIGGER reject_objectionable BEFORE INSERT OR UPDATE OF note ON public.set_layers
  FOR EACH ROW EXECUTE FUNCTION public.reject_objectionable();
DROP TRIGGER IF EXISTS reject_objectionable ON public.profiles;
CREATE TRIGGER reject_objectionable BEFORE UPDATE OF display_name, bio ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.reject_objectionable();

-- ── 3. Quem pode ver o quê ──────────────────────────────────────────────────
-- Falso para contas em exclusão e quando uma das duas bloqueou a outra.
CREATE OR REPLACE FUNCTION public.can_view_author(author uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = author AND deletion_scheduled_at IS NOT NULL)
     AND NOT EXISTS (
       SELECT 1 FROM public.user_blocks
       WHERE (blocker_id = auth.uid() AND blocked_id = author)
          OR (blocker_id = author AND blocked_id = auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.can_view_author(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_view_author(uuid) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Public sets are viewable by anyone" ON public.sets;
CREATE POLICY "Public sets are viewable by anyone" ON public.sets FOR SELECT
  USING (is_public AND hidden_at IS NULL AND public.can_view_author(user_id));
-- set_products e set_layers consultam `sets` sob RLS, então herdam a regra acima.

-- BUG: desde 26/06 a view só devolvia a própria usuária (nomes viravam "Usuária",
-- perfis abriam como "não encontrado"). Agora ela expõe só as colunas públicas.
DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public WITH (security_invoker = false, security_barrier = true) AS
  SELECT user_id, display_name, avatar_url, bio
  FROM public.profiles
  WHERE public.can_view_author(user_id);
-- Essencial: sem o REVOKE, uma view simples assim aceitaria UPDATE/DELETE de qualquer pessoa.
REVOKE ALL ON public.profiles_public FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles_public TO authenticated;

-- Lista para a tela "Pessoas bloqueadas" (a view acima esconde quem está bloqueada).
CREATE OR REPLACE FUNCTION public.get_blocked_users()
RETURNS TABLE (user_id uuid, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.blocked_id, p.display_name FROM public.user_blocks b
  LEFT JOIN public.profiles p ON p.user_id = b.blocked_id
  WHERE b.blocker_id = auth.uid() ORDER BY b.created_at DESC
$$;
REVOKE ALL ON FUNCTION public.get_blocked_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_blocked_users() TO authenticated;

-- BUG: produtos de SETs públicos apareciam vazios para as outras pessoas (RLS de products).
-- A função devolve só o que é público: nunca preço, notas ou data de compra.
CREATE OR REPLACE FUNCTION public.get_public_set_products(p_set_ids uuid[])
RETURNS TABLE (set_id uuid, product_id uuid, name text, brand text, category text, photo_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT sp.set_id, p.id, p.name, p.brand, p.category, p.photo_url
  FROM public.set_products sp
  JOIN public.sets s ON s.id = sp.set_id
  JOIN public.products p ON p.id = sp.product_id AND p.user_id = s.user_id
  WHERE sp.set_id = ANY (p_set_ids[1:50])
    AND (s.user_id = auth.uid() OR (s.is_public AND s.hidden_at IS NULL AND public.can_view_author(s.user_id)))
  ORDER BY sp.created_at, p.id
$$;
REVOKE ALL ON FUNCTION public.get_public_set_products(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_set_products(uuid[]) TO anon, authenticated;

-- BUG: contagem de seguidores de outras pessoas era sempre 0 ou 1.
CREATE OR REPLACE FUNCTION public.get_profile_stats(p_user_id uuid)
RETURNS TABLE (followers bigint, following bigint, products bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    (SELECT count(*) FROM public.user_follows WHERE following_id = p_user_id),
    (SELECT count(*) FROM public.user_follows WHERE follower_id = p_user_id),
    CASE WHEN p_user_id = auth.uid()
      THEN (SELECT count(*) FROM public.products WHERE user_id = p_user_id)
      ELSE (SELECT count(DISTINCT sp.product_id) FROM public.set_products sp JOIN public.sets s ON s.id = sp.set_id
            WHERE s.user_id = p_user_id AND s.is_public AND s.hidden_at IS NULL)
    END
  WHERE public.can_view_author(p_user_id)
$$;
REVOKE ALL ON FUNCTION public.get_profile_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_stats(uuid) TO authenticated;

-- ── 4. Escrita: cada pessoa só altera o que é dela, e só as colunas certas ──
-- Antes era possível alterar as próprias curtidas (likes_count) pela API.
REVOKE INSERT, UPDATE ON public.sets FROM anon, authenticated;
GRANT INSERT (user_id, name, occasion, photo_url, is_public) ON public.sets TO authenticated;
GRANT UPDATE (name, occasion, photo_url, is_public) ON public.sets TO authenticated;

REVOKE INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT INSERT (user_id, display_name) ON public.profiles TO authenticated;
GRANT UPDATE (display_name, avatar_url, bio, monthly_budget, onboarding_completed, currency) ON public.profiles TO authenticated;

-- Antes era possível inserir produtos dentro do SET de outra pessoa.
DROP POLICY IF EXISTS "Users can insert their own set_products" ON public.set_products;
CREATE POLICY "Users can insert their own set_products" ON public.set_products FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.sets s WHERE s.id = set_id AND s.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can update their own set_products" ON public.set_products;
CREATE POLICY "Users can update their own set_products" ON public.set_products FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.sets s WHERE s.id = set_id AND s.user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users can insert their own color codes" ON public.product_color_codes;
CREATE POLICY "Users can insert their own color codes" ON public.product_color_codes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can insert their own purchase history" ON public.purchase_history;
CREATE POLICY "Users can insert their own purchase history" ON public.purchase_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.user_id = auth.uid()));

-- Só dá para curtir/seguir quem é visível (respeita bloqueios).
DROP POLICY IF EXISTS "Users can like sets" ON public.set_likes;
CREATE POLICY "Users can like sets" ON public.set_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.sets s WHERE s.id = set_id));
DROP POLICY IF EXISTS "Users can follow" ON public.user_follows;
CREATE POLICY "Users can follow" ON public.user_follows FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id AND public.can_view_author(following_id));

-- ── 5. Curtidas: o contador nunca mudava em SETs de outras pessoas ──────────
CREATE OR REPLACE FUNCTION public.update_set_likes_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.sets SET likes_count = likes_count + 1 WHERE id = NEW.set_id;
  ELSE
    UPDATE public.sets SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.set_id;
  END IF;
  RETURN NULL;
END $$;

-- ── 6. Integridade: remove sobras de contas/SETs apagados e cria as FKs ─────
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('sets', 'user_id', 'auth.users'), ('set_products', 'user_id', 'auth.users'),
    ('product_color_codes', 'user_id', 'auth.users'), ('purchase_history', 'user_id', 'auth.users'),
    ('set_likes', 'user_id', 'auth.users'), ('set_likes', 'set_id', 'public.sets'),
    ('user_follows', 'follower_id', 'auth.users'), ('user_follows', 'following_id', 'auth.users')
  ) AS t(tbl, col, ref) LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = r.tbl || '_' || r.col || '_fkey') THEN
      EXECUTE format('DELETE FROM public.%I t WHERE NOT EXISTS (SELECT 1 FROM %s x WHERE x.id = t.%I)', r.tbl, r.ref, r.col);
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %s(id) ON DELETE CASCADE',
                     r.tbl, r.tbl || '_' || r.col || '_fkey', r.col, r.ref);
    END IF;
  END LOOP;
END $$;

UPDATE public.sets s SET likes_count = c.n
FROM (SELECT s2.id, count(l.id)::int AS n FROM public.sets s2 LEFT JOIN public.set_likes l ON l.set_id = s2.id GROUP BY s2.id) c
WHERE c.id = s.id AND s.likes_count <> c.n;

-- ── 7. Índices (sem eles cada tela varre a tabela inteira) ──────────────────
CREATE INDEX IF NOT EXISTS idx_products_user ON public.products (user_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_color_codes_product ON public.product_color_codes (product_id);
CREATE INDEX IF NOT EXISTS idx_color_codes_user ON public.product_color_codes (user_id) WHERE is_current;
CREATE INDEX IF NOT EXISTS idx_purchase_history_user ON public.purchase_history (user_id, purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_history_product ON public.purchase_history (product_id);
CREATE INDEX IF NOT EXISTS idx_sets_user ON public.sets (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sets_discover ON public.sets (likes_count DESC, id) WHERE is_public AND hidden_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_set_products_product ON public.set_products (product_id);
CREATE INDEX IF NOT EXISTS idx_set_products_user ON public.set_products (user_id);
CREATE INDEX IF NOT EXISTS idx_set_likes_set ON public.set_likes (set_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_following ON public.user_follows (following_id);

-- Reordenar a biblioteca em uma chamada (antes: uma requisição por produto).
CREATE OR REPLACE FUNCTION public.reorder_products(p_ids uuid[]) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  UPDATE public.products p SET sort_order = o.ord
  FROM unnest(p_ids) WITH ORDINALITY AS o(id, ord)
  WHERE p.id = o.id AND p.user_id = auth.uid() AND p.sort_order IS DISTINCT FROM o.ord
$$;
REVOKE ALL ON FUNCTION public.reorder_products(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_products(uuid[]) TO authenticated;

-- ── 8. Dados antigos ────────────────────────────────────────────────────────
-- Categorias em inglês gravadas por versões antigas e pelo leitor de código de barras.
UPDATE public.products p SET category = m.pt
FROM (VALUES ('Foundation','Base'), ('Lipstick','Batom'), ('Eyeshadow','Sombra'), ('Mascara','Máscara'),
  ('Concealer','Corretivo'), ('Highlighter','Iluminador'), ('Contour','Contorno'), ('Setting Spray','Fixador'), ('Other','Outro')) AS m(en, pt)
WHERE p.category = m.en;

-- BUG: as cores digitadas no cadastro iam para products.color_codes, que nenhuma tela lê.
INSERT INTO public.product_color_codes (product_id, user_id, code, is_current)
SELECT p.id, p.user_id, c.code, c.ord = 1
FROM public.products p, unnest(p.color_codes) WITH ORDINALITY AS c(code, ord)
WHERE NOT EXISTS (SELECT 1 FROM public.product_color_codes x WHERE x.product_id = p.id);

-- Perfis novos recebiam o começo do e-mail como nome público. Como os nomes voltam a
-- ser visíveis, esses (e só esses) são limpos; o app convida a pessoa a escolher um nome.
UPDATE public.profiles p SET display_name = NULL
FROM auth.users u WHERE u.id = p.user_id AND p.display_name = split_part(u.email, '@', 1);

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE nm text := left(NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''), 40);
BEGIN
  IF nm LIKE '%@%' OR public.is_objectionable(nm) THEN nm := NULL; END IF;
  INSERT INTO public.profiles (user_id, display_name, onboarding_completed)
  VALUES (NEW.id, nm, false) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;

-- ── 9. Fotos ────────────────────────────────────────────────────────────────
UPDATE storage.buckets SET file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'product-photos';

-- Antes qualquer pessoa podia listar a pasta de avatares e obter todos os IDs de usuárias.
DROP POLICY IF EXISTS "Public read product photos by key" ON storage.objects;
DROP POLICY IF EXISTS "Users can list their own photos" ON storage.objects;
CREATE POLICY "Users can list their own photos" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'product-photos' AND (
  auth.uid()::text = (storage.foldername(name))[1]
  OR ((storage.foldername(name))[1] IN ('avatars', 'sets') AND auth.uid()::text = (storage.foldername(name))[2])));
DROP POLICY IF EXISTS "Users can delete set photos" ON storage.objects;
CREATE POLICY "Users can delete set photos" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'product-photos' AND (storage.foldername(name))[1] = 'sets' AND auth.uid()::text = (storage.foldername(name))[2]);

-- ── 10. Limite diário de uso da IA (evita que uma conta esgote seus créditos) ─
CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  day date NOT NULL DEFAULT CURRENT_DATE,
  uses integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, kind, day)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage FROM anon, authenticated;
GRANT ALL ON public.ai_usage TO service_role;
CREATE OR REPLACE FUNCTION public.consume_ai_quota(p_user_id uuid, p_kind text, p_limit integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.ai_usage (user_id, kind, uses) VALUES (p_user_id, p_kind, 1)
  ON CONFLICT (user_id, kind, day) DO UPDATE SET uses = ai_usage.uses + 1
  RETURNING uses INTO n;
  RETURN n <= p_limit;
END $$;
REVOKE ALL ON FUNCTION public.consume_ai_quota(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_quota(uuid, text, integer) TO service_role;

-- ── 11. E-mails: 'rate_limited' era gravado pela função mas recusado pela tabela ─
ALTER TABLE public.email_send_log DROP CONSTRAINT IF EXISTS email_send_log_status_check;
ALTER TABLE public.email_send_log ADD CONSTRAINT email_send_log_status_check
  CHECK (status IN ('pending', 'sent', 'suppressed', 'failed', 'bounced', 'complained', 'dlq', 'rate_limited'));

-- ── 12. Exclusão definitiva de contas ───────────────────────────────────────
-- A função SQL antiga apagava linhas de storage.objects direto, o que o Supabase bloqueia:
-- ela falhava inteira e NENHUMA conta era apagada. Quem apaga agora é a Edge Function
-- `purge-accounts`, pela API de Storage e de Auth (o resto cai em cascata pelas FKs).
SELECT cron.unschedule(jobname) FROM cron.job WHERE jobname IN ('purge-scheduled-accounts-daily', 'purge-accounts-hourly');
DROP FUNCTION IF EXISTS public.purge_scheduled_accounts();
SELECT cron.schedule('purge-accounts-hourly', '17 * * * *', $cron$
  SELECT net.http_post(
    url := 'https://hsjwzymmyfmjexwdezoa.supabase.co/functions/v1/purge-accounts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
      'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key')),
    body := '{}'::jsonb)
  WHERE EXISTS (SELECT 1 FROM public.profiles WHERE deletion_scheduled_at <= now())
$cron$);

REVOKE EXECUTE ON FUNCTION public.update_set_likes_count() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.auto_hide_reported_set() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.unfollow_on_block() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reject_objectionable() FROM PUBLIC, anon, authenticated;
