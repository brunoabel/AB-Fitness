-- Denunciar e bloquear (App Store Review Guideline 1.2: apps com conteúdo dos utilizadores).
-- Bloquear: o cliente apaga a amizade; aqui impede-se um novo pedido de amizade nos dois sentidos
-- (e as mensagens já exigem amizade, via are_friends). Denúncias: o autor cria, o admin lê e resolve.

-- 1. Bloqueios
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_blocks_own ON public.user_blocks;
CREATE POLICY user_blocks_own ON public.user_blocks
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = blocker_id)
  WITH CHECK ((SELECT auth.uid()) = blocker_id);

GRANT SELECT, INSERT, DELETE ON public.user_blocks TO authenticated;

-- Há bloqueio entre duas pessoas, em qualquer sentido (SECURITY DEFINER: o bloqueado não vê a linha do outro)
CREATE OR REPLACE FUNCTION public.is_blocked_pair(a UUID, b UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_blocks
    WHERE (blocker_id = a AND blocked_id = b) OR (blocker_id = b AND blocked_id = a)
  );
$$;

REVOKE ALL ON FUNCTION public.is_blocked_pair(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_blocked_pair(UUID, UUID) TO authenticated;

-- Pedido de amizade (migration 20261112) passa a recusar pares bloqueados
DROP POLICY IF EXISTS friendships_insert_as_requester ON public.friendships;
DROP POLICY IF EXISTS "friendships_insert_as_requester" ON public.friendships;
CREATE POLICY friendships_insert_as_requester ON public.friendships FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = requester_id
    AND status = 'pending'
    AND NOT public.is_blocked_pair(requester_id, addressee_id)
  );

-- 2. Denúncias
CREATE TABLE IF NOT EXISTS public.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'profile', 'message')),
  target_id TEXT NOT NULL CHECK (char_length(target_id) BETWEEN 1 AND 100),
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'harassment', 'nudity', 'violence', 'hate', 'other')),
  details TEXT CHECK (details IS NULL OR char_length(details) <= 500),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'removed', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_content_reports_open ON public.content_reports (status, created_at DESC);

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS content_reports_insert_own ON public.content_reports;
CREATE POLICY content_reports_insert_own ON public.content_reports
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = reporter_id AND status = 'open');

DROP POLICY IF EXISTS content_reports_read_own_or_admin ON public.content_reports;
CREATE POLICY content_reports_read_own_or_admin ON public.content_reports
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = reporter_id
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin')
  );

DROP POLICY IF EXISTS content_reports_admin_update ON public.content_reports;
CREATE POLICY content_reports_admin_update ON public.content_reports
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'));

GRANT SELECT, INSERT ON public.content_reports TO authenticated;
GRANT UPDATE (status, resolved_at) ON public.content_reports TO authenticated;

-- Admin remove a publicação denunciada (athlete_posts só pode ser apagada pelo dono pelas políticas normais)
CREATE OR REPLACE FUNCTION public.admin_remove_reported_post(p_report_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target TEXT;
  v_type TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin') THEN
    RAISE EXCEPTION 'Só administradores' USING ERRCODE = '42501';
  END IF;
  SELECT target_id, target_type INTO v_target, v_type FROM public.content_reports WHERE id = p_report_id;
  IF v_type = 'post' THEN
    DELETE FROM public.athlete_posts WHERE id::text = v_target;
  END IF;
  UPDATE public.content_reports SET status = 'removed', resolved_at = now()
  WHERE target_type = v_type AND target_id = v_target AND status = 'open';
END;
$$;

REVOKE ALL ON FUNCTION public.admin_remove_reported_post(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_remove_reported_post(UUID) TO authenticated;
