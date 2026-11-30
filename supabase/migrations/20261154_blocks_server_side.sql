-- Bloqueio aplicado no servidor (App Store 1.2). A 20261152 só impedia novos pedidos de amizade: quem foi bloqueado
-- continuava a encontrar a pessoa na pesquisa, a abrir o Athlete Pass dela (?u=) e, no caso do admin/CEO, a ver as
-- fotos no feed. Aqui as três funções passam a ignorar pares bloqueados, nos dois sentidos.
-- Também: is_blocked_pair só responde a quem faz parte do par (antes revelava bloqueios entre terceiros) e há uma
-- função para listar os meus bloqueios com nome e foto (ecrã "Pessoas bloqueadas").

CREATE OR REPLACE FUNCTION public.is_blocked_pair(a UUID, b UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT auth.uid()) IN (a, b)
    AND EXISTS (
      SELECT 1 FROM public.user_blocks
      WHERE (blocker_id = a AND blocked_id = b) OR (blocker_id = b AND blocked_id = a)
    );
$$;

REVOKE ALL ON FUNCTION public.is_blocked_pair(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_blocked_pair(UUID, UUID) TO authenticated;

-- Pesquisa de atletas (definição da 20261109 + filtro de bloqueio)
CREATE OR REPLACE FUNCTION public.search_athletes(q TEXT)
RETURNS TABLE (id UUID, username TEXT, full_name TEXT, avatar_url TEXT, athlete_tag TEXT, friendship_status TEXT, i_requested BOOLEAN)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.username, p.full_name, p.avatar_url, p.athlete_tag, f.status, (f.requester_id = auth.uid())
  FROM profiles p
  LEFT JOIN friendships f
    ON LEAST(f.requester_id, f.addressee_id) = LEAST(p.id, auth.uid())
   AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(p.id, auth.uid())
  WHERE auth.uid() IS NOT NULL
    AND p.id <> auth.uid()
    AND char_length(trim(q)) >= 2
    AND privacy_flag(p.privacy_settings, 'public_profile')
    AND COALESCE(f.status, '') <> 'blocked'
    AND NOT public.is_blocked_pair(auth.uid(), p.id)
    AND (p.username LIKE lower(ltrim(trim(q), '@')) || '%' OR lower(p.full_name) LIKE '%' || lower(trim(q)) || '%')
  ORDER BY (p.username = lower(ltrim(trim(q), '@'))) DESC, p.username NULLS LAST
  LIMIT 20;
$$;
REVOKE EXECUTE ON FUNCTION public.search_athletes(TEXT) FROM anon;

-- Athlete Pass público (definição da 20261127 + filtro de bloqueio para quem tem sessão)
CREATE OR REPLACE FUNCTION public.get_public_athlete_pass(p_username TEXT)
RETURNS TABLE (
    id UUID,
    username TEXT,
    full_name TEXT,
    avatar_url TEXT,
    bio TEXT,
    athlete_tag TEXT,
    home_gym TEXT,
    cover_style TEXT,
    featured_stat TEXT,
    is_verified BOOLEAN,
    is_pro BOOLEAN,
    is_ceo BOOLEAN,
    total_workouts INT,
    streak INT,
    monthly_volume_kg NUMERIC,
    friendship_status TEXT,
    i_requested BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    WITH target AS (
        SELECT
            p.*,
            lower(ltrim(trim(COALESCE(p_username, '')), '@')) AS q_user
        FROM public.profiles p
        WHERE p.username IS NOT NULL
          AND char_length(ltrim(trim(COALESCE(p_username, '')), '@')) >= 3
          AND lower(p.username) = lower(ltrim(trim(COALESCE(p_username, '')), '@'))
          AND public.privacy_flag(p.privacy_settings, 'public_profile', true)
        LIMIT 1
    ),
    stats AS (
        SELECT
            t.id,
            CASE
                WHEN public.privacy_flag(t.privacy_settings, 'show_history', true)
                    THEN (SELECT COUNT(*)::int FROM public.workout_sessions s WHERE s.user_id = t.id)
                ELSE 0
            END AS total_workouts,
            CASE
                WHEN public.privacy_flag(t.privacy_settings, 'show_streak', true)
                    THEN public.athlete_streak(t.id)
                ELSE 0
            END AS streak,
            CASE
                WHEN public.privacy_flag(t.privacy_settings, 'show_weights', true)
                    THEN (SELECT w.volume_kg FROM public.athlete_window_stats(t.id, 30) w)
                ELSE 0::numeric
            END AS monthly_volume_kg
        FROM target t
    )
    SELECT
        t.id,
        t.username,
        t.full_name,
        t.avatar_url,
        t.bio,
        t.athlete_tag,
        t.home_gym,
        t.cover_style,
        t.featured_stat,
        COALESCE(t.is_verified, false) AS is_verified,
        (COALESCE(t.is_pro, false) OR COALESCE(t.is_premium, false) OR t.role = 'ceo') AS is_pro,
        (t.role = 'ceo') AS is_ceo,
        st.total_workouts,
        st.streak,
        st.monthly_volume_kg,
        f.status AS friendship_status,
        (f.requester_id = (SELECT auth.uid())) AS i_requested
    FROM target t
    JOIN stats st ON st.id = t.id
    LEFT JOIN public.friendships f
      ON (SELECT auth.uid()) IS NOT NULL
     AND LEAST(f.requester_id, f.addressee_id) = LEAST(t.id, (SELECT auth.uid()))
     AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(t.id, (SELECT auth.uid()))
    WHERE COALESCE(f.status, '') <> 'blocked'
      AND ((SELECT auth.uid()) IS NULL OR NOT public.is_blocked_pair((SELECT auth.uid()), t.id));
$$;
REVOKE EXECUTE ON FUNCTION public.get_public_athlete_pass(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_athlete_pass(TEXT) TO anon, authenticated;

-- Feed de fotos (definição da 20261139 + filtro de bloqueio)
CREATE OR REPLACE FUNCTION public.get_friend_posts(max_items INT DEFAULT 30)
RETURNS TABLE (
    id UUID,
    user_id UUID,
    image_url TEXT,
    caption TEXT,
    respect_count INT,
    created_at TIMESTAMPTZ,
    username TEXT,
    full_name TEXT,
    avatar_url TEXT,
    is_verified BOOLEAN,
    is_ceo BOOLEAN,
    respected_by_me BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT
        ap.id,
        ap.user_id,
        ap.image_url,
        ap.caption,
        ap.respect_count,
        ap.created_at,
        p.username,
        p.full_name,
        p.avatar_url,
        COALESCE(p.is_verified, false) AS is_verified,
        (p.role = 'ceo') AS is_ceo,
        EXISTS (
            SELECT 1 FROM public.post_respects pr
            WHERE pr.post_id = ap.id AND pr.user_id = (SELECT auth.uid())
        ) AS respected_by_me
    FROM public.athlete_posts ap
    JOIN public.profiles p ON p.id = ap.user_id
    WHERE (SELECT auth.uid()) IS NOT NULL
      AND (
          ap.user_id = (SELECT auth.uid())
          OR public.are_friends((SELECT auth.uid()), ap.user_id)
          OR EXISTS (
              SELECT 1 FROM public.profiles me
              WHERE me.id = (SELECT auth.uid()) AND me.role IN ('admin', 'ceo')
          )
      )
      AND (ap.user_id = (SELECT auth.uid()) OR NOT public.is_blocked_pair((SELECT auth.uid()), ap.user_id))
    ORDER BY ap.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(max_items, 30), 1), 100);
$$;
REVOKE ALL ON FUNCTION public.get_friend_posts(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_friend_posts(INT) TO authenticated;

-- Os meus bloqueios com nome e foto, para o ecrã "Pessoas bloqueadas" (o cliente não lê perfis de terceiros)
CREATE OR REPLACE FUNCTION public.list_my_blocks()
RETURNS TABLE (blocked_id UUID, username TEXT, full_name TEXT, avatar_url TEXT, created_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.blocked_id, p.username, p.full_name, p.avatar_url, b.created_at
  FROM public.user_blocks b
  LEFT JOIN public.profiles p ON p.id = b.blocked_id
  WHERE b.blocker_id = (SELECT auth.uid())
  ORDER BY b.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.list_my_blocks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_blocks() TO authenticated;
