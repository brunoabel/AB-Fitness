-- AB Fitness: Moderação do Clube e Segurança (App Store 1.2)
-- Idempotente. Correr no SQL Editor do Supabase como postgres, DEPOIS de 20261155_ab_coach_quota_utc.sql.
BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = current_user AND (rolbypassrls OR rolsuper)) THEN
        RAISE EXCEPTION 'O papel % não tem BYPASSRLS; corre esta migration como postgres.', current_user;
    END IF;
END $$;

-- ============================================================================
-- 1. Filtro servidor de conteúdo ofensivo (pt-PT, pt-BR e inglês)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.contains_offensive_content(p_text TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT CASE
        WHEN p_text IS NULL OR btrim(p_text) = '' THEN false
        ELSE translate(
            lower(p_text),
            'áàâãäéèêëíìîïóòôõöúùûüçñ',
            'aaaaaeeeeiiiiooooouuuucn'
        ) ~* '\y(caralho|caralhos|foda-se|fodase|foder|fodido|fodida|fdp|puta|putas|putaria|puto|filho da puta|filha da puta|merda|merdas|cabrao|corno|corna|paneleiro|paneleiros|viado|viados|bicha|sapatao|macaco|crioulo|estupro|estuprar|violacao|pedofilo|pedofilia|nazi|nazista|hitler|suicidio|mata-te|matar-te|se mata|cona|conas|broche|otario|otaria|imbecil|retardado|retardada|mongoloide|fuck|fucking|fucker|motherfucker|bitch|bitches|whore|slut|cunt|cock|dick|pussy|nigger|nigga|faggot|fag|kike|chink|retard|retarded|rapist|rape|kill yourself|kys|porn|xxx)\y'
    END;
$$;

CREATE OR REPLACE FUNCTION public.contains_offensive_username(p_text TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
    SELECT CASE
        WHEN p_text IS NULL OR btrim(p_text) = '' THEN false
        ELSE regexp_replace(
            translate(
                lower(p_text),
                'áàâãäéèêëíìîïóòôõöúùûüçñ',
                'aaaaaeeeeiiiiooooouuuucn'
            ),
            '[^a-z0-9]',
            '',
            'g'
        ) ~ '(caralho|fodase|foder|fdp|puta|putaria|cabrao|paneleiro|viado|pedofilo|pedofilia|estupro|nazi|nazista|hitler|fuck|motherfucker|bitch|whore|slut|cunt|nigger|nigga|faggot|retard|rapist|porn)'
        OR public.contains_offensive_content(regexp_replace(p_text, '[._-]+', ' ', 'g'))
    END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_clean_social_text()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_TABLE_NAME = 'athlete_posts' THEN
        IF public.contains_offensive_content(NEW.caption) THEN
            RAISE EXCEPTION 'Conteúdo impróprio não permitido na legenda.' USING ERRCODE = '22023';
        END IF;
    ELSIF TG_TABLE_NAME = 'profiles' THEN
        IF (TG_OP = 'INSERT' OR NEW.bio IS DISTINCT FROM OLD.bio) AND public.contains_offensive_content(NEW.bio) THEN
            RAISE EXCEPTION 'Conteúdo impróprio não permitido na biografia.' USING ERRCODE = '22023';
        END IF;
        IF (TG_OP = 'INSERT' OR NEW.username IS DISTINCT FROM OLD.username) AND public.contains_offensive_username(NEW.username) THEN
            RAISE EXCEPTION 'Nome de utilizador não permitido.' USING ERRCODE = '22023';
        END IF;
    ELSIF TG_TABLE_NAME = 'friend_messages' THEN
        IF public.contains_offensive_content(NEW.content) THEN
            RAISE EXCEPTION 'Conteúdo impróprio não permitido na mensagem.' USING ERRCODE = '22023';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_clean_social_text() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_athlete_posts_clean_text ON public.athlete_posts;
CREATE TRIGGER trg_athlete_posts_clean_text
    BEFORE INSERT OR UPDATE OF caption ON public.athlete_posts
    FOR EACH ROW EXECUTE FUNCTION public.enforce_clean_social_text();

DROP TRIGGER IF EXISTS trg_profiles_clean_text ON public.profiles;
CREATE TRIGGER trg_profiles_clean_text
    BEFORE INSERT OR UPDATE OF bio, username ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.enforce_clean_social_text();

DROP TRIGGER IF EXISTS trg_friend_messages_clean_text ON public.friend_messages;
CREATE TRIGGER trg_friend_messages_clean_text
    BEFORE INSERT OR UPDATE OF content ON public.friend_messages
    FOR EACH ROW EXECUTE FUNCTION public.enforce_clean_social_text();

-- ============================================================================
-- 2. Suspensão de contas em profiles + guarda de colunas + bloqueio em RLS
-- ============================================================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended_reason TEXT;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_privileged BOOLEAN := coalesce(auth.role(), '') = 'service_role'
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'ceo')
        );
BEGIN
    IF v_privileged THEN
        RETURN NEW;
    END IF;

    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.is_premium IS DISTINCT FROM OLD.is_premium
       OR NEW.is_pro IS DISTINCT FROM OLD.is_pro
       OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
       OR NEW.trainer_subscription_active IS DISTINCT FROM OLD.trainer_subscription_active
       OR NEW.trainer_role_from_stripe IS DISTINCT FROM OLD.trainer_role_from_stripe
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason
    THEN
        RAISE EXCEPTION 'Não é permitido alterar o papel ou estatuto de verificação/subscrição/suspensão do utilizador.'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
       OR NEW.trial_granted_at IS DISTINCT FROM OLD.trial_granted_at
    THEN
        IF coalesce(current_setting('ab.trial_grant', true), '') <> 'on'
           OR NEW.trial_ends_at > now() + interval '15 days'
        THEN
            RAISE EXCEPTION 'Não é permitido alterar o período de teste.' USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_profile_role_change() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sanitize_profile_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF coalesce(auth.role(), '') IN ('authenticated', 'anon') THEN
        NEW.is_pro := false;
        NEW.is_premium := false;
        NEW.is_verified := false;
        NEW.trial_ends_at := NULL;
        NEW.trial_granted_at := NULL;
        NEW.stripe_customer_id := NULL;
        NEW.trainer_subscription_active := false;
        NEW.trainer_role_from_stripe := false;
        NEW.suspended_at := NULL;
        NEW.suspended_reason := NULL;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sanitize_profile_insert() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_account_active(p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT NOT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = p_uid AND p.suspended_at IS NOT NULL
    );
$$;

REVOKE ALL ON FUNCTION public.is_account_active(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_account_active(UUID) TO authenticated;

DROP POLICY IF EXISTS "athlete_posts_insert" ON public.athlete_posts;
CREATE POLICY "athlete_posts_insert" ON public.athlete_posts FOR INSERT TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id AND public.is_account_active((SELECT auth.uid())));

DROP POLICY IF EXISTS "friend_messages_insert" ON public.friend_messages;
CREATE POLICY "friend_messages_insert" ON public.friend_messages FOR INSERT TO authenticated
    WITH CHECK (
        (SELECT auth.uid()) = sender_id
        AND public.are_friends(sender_id, receiver_id)
        AND public.is_account_active((SELECT auth.uid()))
    );

DROP POLICY IF EXISTS friendships_insert_as_requester ON public.friendships;
DROP POLICY IF EXISTS "friendships_insert_as_requester" ON public.friendships;
CREATE POLICY friendships_insert_as_requester ON public.friendships FOR INSERT TO authenticated
    WITH CHECK (
        (SELECT auth.uid()) = requester_id
        AND status = 'pending'
        AND NOT public.is_blocked_pair(requester_id, addressee_id)
        AND public.is_account_active((SELECT auth.uid()))
    );

-- ============================================================================
-- 3. RPCs de Moderação (conteúdo real das denúncias e suspensão de conta)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_list_open_reports()
RETURNS TABLE (
    id UUID,
    target_type TEXT,
    target_id TEXT,
    target_user_id UUID,
    resolved_target_user_id UUID,
    reason TEXT,
    details TEXT,
    created_at TIMESTAMPTZ,
    post_image_url TEXT,
    post_caption TEXT,
    message_content TEXT,
    target_full_name TEXT,
    target_username TEXT,
    target_avatar_url TEXT,
    target_suspended_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.role IN ('admin', 'ceo')) THEN
        RAISE EXCEPTION 'Só administradores' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        r.id,
        r.target_type,
        r.target_id,
        r.target_user_id,
        COALESCE(
            r.target_user_id,
            ap.user_id,
            fm.sender_id,
            CASE WHEN r.target_type = 'profile' AND r.target_id ~* '^[0-9a-f-]{36}$' THEN r.target_id::uuid ELSE NULL END
        ) AS resolved_target_user_id,
        r.reason,
        r.details,
        r.created_at,
        ap.image_url AS post_image_url,
        ap.caption AS post_caption,
        fm.content AS message_content,
        tp.full_name AS target_full_name,
        tp.username AS target_username,
        tp.avatar_url AS target_avatar_url,
        tp.suspended_at AS target_suspended_at
    FROM public.content_reports r
    LEFT JOIN public.athlete_posts ap
        ON r.target_type = 'post' AND ap.id::text = r.target_id
    LEFT JOIN public.friend_messages fm
        ON r.target_type = 'message' AND fm.id::text = r.target_id
    LEFT JOIN public.profiles tp
        ON tp.id = COALESCE(
            r.target_user_id,
            ap.user_id,
            fm.sender_id,
            CASE WHEN r.target_type = 'profile' AND r.target_id ~* '^[0-9a-f-]{36}$' THEN r.target_id::uuid ELSE NULL END
        )
    WHERE r.status = 'open'
    ORDER BY r.created_at ASC
    LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_open_reports() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_open_reports() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_suspend_user(
    p_user_id UUID,
    p_reason TEXT DEFAULT NULL,
    p_suspend BOOLEAN DEFAULT true
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor UUID := (SELECT auth.uid());
    v_target_role TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_actor AND p.role IN ('admin', 'ceo')) THEN
        RAISE EXCEPTION 'Só administradores' USING ERRCODE = '42501';
    END IF;
    IF p_user_id IS NULL OR p_user_id = v_actor THEN
        RAISE EXCEPTION 'Não é possível suspender esta conta.' USING ERRCODE = '22023';
    END IF;
    SELECT role INTO v_target_role FROM public.profiles WHERE id = p_user_id;
    IF v_target_role IN ('admin', 'ceo') THEN
        RAISE EXCEPTION 'Não é permitido suspender contas de moderação.' USING ERRCODE = '42501';
    END IF;

    IF p_suspend THEN
        UPDATE public.profiles
        SET suspended_at = now(),
            suspended_reason = NULLIF(btrim(coalesce(p_reason, '')), '')
        WHERE id = p_user_id;
    ELSE
        UPDATE public.profiles
        SET suspended_at = NULL,
            suspended_reason = NULL
        WHERE id = p_user_id;
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_suspend_user(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_suspend_user(UUID, TEXT, BOOLEAN) TO authenticated;

-- ============================================================================
-- 4. Impedir denúncias abertas repetidas do mesmo denunciante ao mesmo alvo
-- ============================================================================
WITH ranked AS (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY reporter_id, target_type, target_id ORDER BY created_at ASC, id ASC) AS rn
    FROM public.content_reports
    WHERE status = 'open'
)
UPDATE public.content_reports cr
SET status = 'dismissed',
    resolved_at = coalesce(cr.resolved_at, now())
FROM ranked r
WHERE cr.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_content_reports_unique_open
    ON public.content_reports (reporter_id, target_type, target_id)
    WHERE status = 'open';

-- ============================================================================
-- 5. Validação de publicações no servidor (URL do bucket posts + limite da legenda)
-- ============================================================================
ALTER TABLE public.athlete_posts DROP CONSTRAINT IF EXISTS athlete_posts_image_url_posts_bucket;
ALTER TABLE public.athlete_posts ADD CONSTRAINT athlete_posts_image_url_posts_bucket
    CHECK (image_url LIKE 'https://tegdtjmglvrvgerrtivx.supabase.co/storage/v1/object/public/posts/%') NOT VALID;

ALTER TABLE public.athlete_posts DROP CONSTRAINT IF EXISTS athlete_posts_caption_max_len;
ALTER TABLE public.athlete_posts ADD CONSTRAINT athlete_posts_caption_max_len
    CHECK (caption IS NULL OR char_length(caption) <= 500) NOT VALID;

COMMIT;
