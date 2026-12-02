-- AB Fitness: Trainer Hub v2, proteção da resposta do PT ao check-in.
-- A policy workout_sessions_update_own deixa o atleta atualizar qualquer coluna das suas sessões,
-- incluindo coach_reply (20261202). Sem esta guarda, o atleta podia escrever uma "resposta do PT" falsa.
-- Só a RPC reply_to_athlete_session (que valida is_active_trainer_of) pode mexer em coach_reply/coach_replied_at:
-- ela liga a flag de transação ab.coach_reply_rpc; qualquer outra escrita mantém os valores anteriores.
-- Idempotente; requer 20261202.
BEGIN;

CREATE OR REPLACE FUNCTION public.guard_workout_session_coach_reply()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF COALESCE(current_setting('ab.coach_reply_rpc', true), '') = 'on' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.coach_reply := NULL;
        NEW.coach_replied_at := NULL;
    ELSE
        -- Reverte em silêncio (não falha): a sincronização do atleta continua a funcionar
        NEW.coach_reply := OLD.coach_reply;
        NEW.coach_replied_at := OLD.coach_replied_at;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_workout_session_coach_reply ON public.workout_sessions;
CREATE TRIGGER trg_guard_workout_session_coach_reply
    BEFORE INSERT OR UPDATE OF coach_reply, coach_replied_at ON public.workout_sessions
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_workout_session_coach_reply();

CREATE OR REPLACE FUNCTION public.reply_to_athlete_session(p_session_id UUID, p_reply TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_athlete_id UUID;
    v_clean TEXT;
BEGIN
    SELECT user_id INTO v_athlete_id
    FROM public.workout_sessions
    WHERE id = p_session_id;

    IF v_athlete_id IS NULL THEN
        RAISE EXCEPTION 'Sessão não encontrada.' USING ERRCODE = '22023';
    END IF;

    IF NOT public.is_active_trainer_of(v_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para responder a esta sessão.' USING ERRCODE = '42501';
    END IF;

    v_clean := left(trim(COALESCE(p_reply, '')), 500);

    -- Flag local à transação: só esta RPC passa pela guarda do trigger
    PERFORM set_config('ab.coach_reply_rpc', 'on', true);

    IF v_clean = '' THEN
        UPDATE public.workout_sessions
        SET coach_reply = NULL,
            coach_replied_at = NULL
        WHERE id = p_session_id;
    ELSE
        UPDATE public.workout_sessions
        SET coach_reply = v_clean,
            coach_replied_at = timezone('utc'::text, now())
        WHERE id = p_session_id;
    END IF;

    PERFORM set_config('ab.coach_reply_rpc', 'off', true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reply_to_athlete_session(UUID, TEXT) FROM PUBLIC;
-- O Supabase dá EXECUTE a anon por omissão (default privileges); só utilizadores com sessão podem responder
REVOKE EXECUTE ON FUNCTION public.reply_to_athlete_session(UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.reply_to_athlete_session(UUID, TEXT) TO authenticated;

COMMIT;
