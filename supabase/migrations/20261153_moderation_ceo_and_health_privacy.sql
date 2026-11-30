-- Moderação também para o papel 'ceo' (o cliente já trata o CEO como admin e mostra-lhe o painel Moderação).
-- Antes, a 20261152 só aceitava role = 'admin': o painel aparecia vazio e "Remover publicação" dava "Só administradores".

DROP POLICY IF EXISTS content_reports_read_own_or_admin ON public.content_reports;
CREATE POLICY content_reports_read_own_or_admin ON public.content_reports
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.uid()) = reporter_id
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo'))
  );

DROP POLICY IF EXISTS content_reports_admin_update ON public.content_reports;
CREATE POLICY content_reports_admin_update ON public.content_reports
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')));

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
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'ceo')) THEN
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

-- Apple Health fica só no aparelho (Política de Privacidade; App Store 5.1.3): apaga o que já tinha subido
-- e deixa de chegar ao PT pelo get_athlete_recovery_for_trainer.
DELETE FROM public.athlete_biometrics WHERE provider = 'apple_health';

-- AB Coach: devolve a unidade de quota quando o Gemini falha (erro, 429, timeout, resposta vazia).
-- Só a service_role (a edge function ab-coach) a pode chamar: se fosse do cliente, servia para repor a quota à vontade.
CREATE OR REPLACE FUNCTION public.refund_ab_coach_quota(p_user_id UUID, p_kind TEXT DEFAULT 'chat')
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.ab_coach_usage u
  SET count = u.count - 1
  WHERE u.user_id = p_user_id
    AND u.kind = CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END
    AND u.count > 0
    AND u.day = (
      SELECT max(x.day) FROM public.ab_coach_usage x
      WHERE x.user_id = p_user_id AND x.kind = CASE WHEN p_kind = 'narrative' THEN 'narrative' ELSE 'chat' END
    );
$$;

REVOKE ALL ON FUNCTION public.refund_ab_coach_quota(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ab_coach_quota(UUID, TEXT) TO service_role;
