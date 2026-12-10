-- Conversa PT-atleta (TrainerChatSheet.jsx).
-- 1. Quem recebe só pode marcar como lida: a política trainer_messages_update_read deixava mudar qualquer coluna
--    (incluindo o texto) das mensagens do outro. Fica só a coluna read_at.
-- 2. A tabela entra no Realtime para as mensagens e o "Visto" chegarem na hora; o RLS de leitura continua a valer.
REVOKE UPDATE ON public.trainer_messages FROM anon, authenticated;
GRANT UPDATE (read_at) ON public.trainer_messages TO authenticated;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
       AND NOT EXISTS (
           SELECT 1 FROM pg_publication_tables
           WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'trainer_messages'
       ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.trainer_messages;
    END IF;
END $$;
