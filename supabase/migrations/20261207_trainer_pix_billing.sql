-- AB Fitness: cobrança por Pix no Trainer Hub (Fase A, sem provedor de pagamento).
-- O aluno paga do próprio banco para a chave Pix do PT; a AB Fitness só gera o código e regista o estado.
-- A confirmação do pagamento é feita pelo PT. O treino do aluno nunca depende do estado da cobrança.
-- Escritas em trainer_charges só por RPC. Idempotente: pode correr mais de uma vez no SQL Editor.
BEGIN;

-- ============================================================================
-- 1. Chave Pix do PT (só o próprio PT lê e escreve; o aluno recebe-a por RPC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.trainer_pix_settings (
    trainer_id UUID PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
    key_type TEXT NOT NULL CHECK (key_type IN ('cpf', 'cnpj', 'phone', 'email', 'evp')),
    pix_key TEXT NOT NULL CHECK (char_length(pix_key) BETWEEN 5 AND 77),
    receiver_name TEXT NOT NULL CHECK (char_length(receiver_name) BETWEEN 1 AND 25),
    receiver_city TEXT NOT NULL CHECK (char_length(receiver_city) BETWEEN 1 AND 15),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.trainer_pix_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS trainer_pix_settings_own ON public.trainer_pix_settings;
CREATE POLICY trainer_pix_settings_own ON public.trainer_pix_settings FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = trainer_id)
    WITH CHECK ((SELECT auth.uid()) = trainer_id);

-- ============================================================================
-- 2. Cobranças (uma por aluno e por mês de referência, exceto canceladas)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.trainer_charges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trainer_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    athlete_id UUID NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 10000000),
    currency TEXT NOT NULL DEFAULT 'BRL' CHECK (currency = 'BRL'),
    reference_month DATE NOT NULL,
    due_date DATE NOT NULL,
    txid TEXT NOT NULL UNIQUE CHECK (txid ~ '^[A-Za-z0-9]{1,25}$'),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reported', 'paid', 'cancelled')),
    reported_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT trainer_charges_not_self CHECK (trainer_id <> athlete_id),
    CONSTRAINT trainer_charges_month_start CHECK (reference_month = date_trunc('month', reference_month)::date)
);
ALTER TABLE public.trainer_charges ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS trainer_charges_one_per_month
    ON public.trainer_charges (trainer_id, athlete_id, reference_month)
    WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS trainer_charges_trainer_idx ON public.trainer_charges (trainer_id, athlete_id, reference_month DESC);
CREATE INDEX IF NOT EXISTS trainer_charges_athlete_idx ON public.trainer_charges (athlete_id, status);

-- Leitura: o PT que cobra e o aluno cobrado. Sem políticas de escrita: tudo passa pelas funções abaixo.
DROP POLICY IF EXISTS trainer_charges_select ON public.trainer_charges;
CREATE POLICY trainer_charges_select ON public.trainer_charges FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = trainer_id OR (SELECT auth.uid()) = athlete_id);

-- ============================================================================
-- 3. PT cria a cobrança de um mês (devolve a existente se já houver)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_trainer_charge(
    p_athlete_id UUID,
    p_amount_cents INTEGER,
    p_due_date DATE
)
RETURNS public.trainer_charges
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_row public.trainer_charges;
BEGIN
    IF v_uid IS NULL OR NOT public.is_active_trainer_of(p_athlete_id) THEN
        RAISE EXCEPTION 'Sem permissão para cobrar este aluno.' USING ERRCODE = '42501';
    END IF;
    IF p_due_date IS NULL THEN
        RAISE EXCEPTION 'Indique a data de vencimento.' USING ERRCODE = '22023';
    END IF;
    IF p_amount_cents IS NULL OR p_amount_cents <= 0 OR p_amount_cents > 10000000 THEN
        RAISE EXCEPTION 'Valor da cobrança inválido.' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.trainer_pix_settings WHERE trainer_id = v_uid) THEN
        RAISE EXCEPTION 'Cadastre a sua chave Pix antes de cobrar.' USING ERRCODE = 'P0001';
    END IF;

    SELECT * INTO v_row FROM public.trainer_charges
    WHERE trainer_id = v_uid
      AND athlete_id = p_athlete_id
      AND reference_month = date_trunc('month', p_due_date)::date
      AND status <> 'cancelled'
    LIMIT 1;
    IF FOUND THEN
        RETURN v_row;
    END IF;

    INSERT INTO public.trainer_charges (trainer_id, athlete_id, amount_cents, reference_month, due_date, txid)
    VALUES (
        v_uid,
        p_athlete_id,
        p_amount_cents,
        date_trunc('month', p_due_date)::date,
        p_due_date,
        'AB' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 23))
    )
    RETURNING * INTO v_row;
    RETURN v_row;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_trainer_charge(UUID, INTEGER, DATE) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_trainer_charge(UUID, INTEGER, DATE) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_trainer_charge(UUID, INTEGER, DATE) TO authenticated;

-- ============================================================================
-- 4. Ao abrir o Hub: cria as cobranças do mês que vencem em até 5 dias (ou já venceram).
--    Só mensalidades em BRL, com valor e vencimento, não pausadas, e só se o PT tiver chave Pix.
--    Um mês com cobrança cancelada não é recriado automaticamente.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.ensure_trainer_monthly_charges()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_count INTEGER := 0;
BEGIN
    IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.trainer_pix_settings WHERE trainer_id = v_uid) THEN
        RETURN 0;
    END IF;

    WITH due AS (
        SELECT r.athlete_id, r.monthly_fee_cents, r.next_due_date
        FROM public.trainer_rosters r
        WHERE r.trainer_id = v_uid
          AND r.status = 'active'
          AND r.currency = 'BRL'
          AND r.monthly_fee_cents > 0
          AND r.next_due_date IS NOT NULL
          AND r.billing_status <> 'paused'
          AND r.next_due_date <= (timezone('America/Sao_Paulo', now()))::date + 5
          AND NOT EXISTS (
              SELECT 1 FROM public.trainer_charges c
              WHERE c.trainer_id = r.trainer_id
                AND c.athlete_id = r.athlete_id
                AND c.reference_month = date_trunc('month', r.next_due_date)::date
          )
    ), ins AS (
        INSERT INTO public.trainer_charges (trainer_id, athlete_id, amount_cents, reference_month, due_date, txid)
        SELECT v_uid, d.athlete_id, d.monthly_fee_cents, date_trunc('month', d.next_due_date)::date, d.next_due_date,
               'AB' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 23))
        FROM due d
        ON CONFLICT DO NOTHING
        RETURNING 1
    )
    SELECT count(*)::int INTO v_count FROM ins;
    RETURN v_count;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ensure_trainer_monthly_charges() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.ensure_trainer_monthly_charges() FROM anon;
GRANT EXECUTE ON FUNCTION public.ensure_trainer_monthly_charges() TO authenticated;

-- ============================================================================
-- 5. Aluno: cobranças em aberto com os dados para montar o Pix
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_my_trainer_charges()
RETURNS TABLE (
    id UUID,
    trainer_id UUID,
    trainer_name TEXT,
    amount_cents INTEGER,
    reference_month DATE,
    due_date DATE,
    txid TEXT,
    status TEXT,
    reported_at TIMESTAMPTZ,
    pix_key TEXT,
    receiver_name TEXT,
    receiver_city TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT c.id, c.trainer_id, p.full_name, c.amount_cents, c.reference_month, c.due_date, c.txid, c.status,
           c.reported_at, s.pix_key, s.receiver_name, s.receiver_city
    FROM public.trainer_charges c
    JOIN public.trainer_rosters r
      ON r.trainer_id = c.trainer_id AND r.athlete_id = c.athlete_id AND r.status = 'active'
    LEFT JOIN public.profiles p ON p.id = c.trainer_id
    LEFT JOIN public.trainer_pix_settings s ON s.trainer_id = c.trainer_id
    WHERE c.athlete_id = (SELECT auth.uid())
      AND c.status IN ('pending', 'reported')
    ORDER BY c.due_date ASC
    LIMIT 6;
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_trainer_charges() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_my_trainer_charges() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_trainer_charges() TO authenticated;

-- ============================================================================
-- 6. Aluno avisa que pagou (pendente -> informado)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.report_trainer_charge_paid(p_charge_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
BEGIN
    UPDATE public.trainer_charges
    SET status = 'reported', reported_at = timezone('utc'::text, now())
    WHERE id = p_charge_id AND athlete_id = v_uid AND status = 'pending';
    IF NOT FOUND AND NOT EXISTS (
        SELECT 1 FROM public.trainer_charges
        WHERE id = p_charge_id AND athlete_id = v_uid AND status IN ('reported', 'paid')
    ) THEN
        RAISE EXCEPTION 'Cobrança não encontrada.' USING ERRCODE = 'P0002';
    END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.report_trainer_charge_paid(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.report_trainer_charge_paid(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.report_trainer_charge_paid(UUID) TO authenticated;

-- ============================================================================
-- 7. PT confirma o recebimento: fecha a cobrança e põe a mensalidade em dia
-- ============================================================================
CREATE OR REPLACE FUNCTION public.confirm_trainer_charge_paid(
    p_charge_id UUID,
    p_next_due_date DATE DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_athlete UUID;
    v_due DATE;
BEGIN
    UPDATE public.trainer_charges
    SET status = 'paid', paid_at = timezone('utc'::text, now())
    WHERE id = p_charge_id AND trainer_id = v_uid AND status IN ('pending', 'reported')
    RETURNING athlete_id, due_date INTO v_athlete, v_due;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cobrança não encontrada ou já fechada.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.trainer_rosters
    SET billing_status = 'paid',
        last_paid_at = timezone('utc'::text, now()),
        next_due_date = COALESCE(p_next_due_date, (v_due + interval '1 month')::date)
    WHERE trainer_id = v_uid
      AND athlete_id = v_athlete
      AND status = 'active';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.confirm_trainer_charge_paid(UUID, DATE) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.confirm_trainer_charge_paid(UUID, DATE) FROM anon;
GRANT EXECUTE ON FUNCTION public.confirm_trainer_charge_paid(UUID, DATE) TO authenticated;

-- ============================================================================
-- 8. PT cancela uma cobrança em aberto
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cancel_trainer_charge(p_charge_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.trainer_charges
    SET status = 'cancelled', cancelled_at = timezone('utc'::text, now())
    WHERE id = p_charge_id AND trainer_id = (SELECT auth.uid()) AND status IN ('pending', 'reported');
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cobrança não encontrada ou já fechada.' USING ERRCODE = 'P0002';
    END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cancel_trainer_charge(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.cancel_trainer_charge(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_trainer_charge(UUID) TO authenticated;

COMMIT;
