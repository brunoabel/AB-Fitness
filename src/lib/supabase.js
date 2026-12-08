import { createClient } from '@supabase/supabase-js';

// Variáveis de ambiente fornecidas pela Vercel / .env local com fallback de segurança do projeto oficial
const DEFAULT_SUPABASE_URL = 'https://tegdtjmglvrvgerrtivx.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlZ2R0am1nbHZydmdlcnJ0aXZ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyMjI0MjMsImV4cCI6MjEwMTc5ODQyM30.9QCEIfHfhtRqfG3xrpHLYmb5-Zd-OonMp_IraT0rzk4';

const isValidEnvValue = (val) =>
  typeof val === 'string' &&
  val.trim() !== '' &&
  !val.includes('your-') &&
  !val.includes('placeholder');

const rawUrl = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_URL : undefined;
const rawKey = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_SUPABASE_ANON_KEY : undefined;

const supabaseUrl = isValidEnvValue(rawUrl) ? rawUrl.trim() : DEFAULT_SUPABASE_URL;
const supabaseAnonKey = isValidEnvValue(rawKey) ? rawKey.trim() : DEFAULT_SUPABASE_ANON_KEY;

export const SUPABASE_URL = supabaseUrl;
export const SUPABASE_ANON_KEY = supabaseAnonKey;

// Verifica se as credenciais do Supabase foram configuradas
export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl && 
    supabaseAnonKey && 
    supabaseUrl !== 'https://your-project.supabase.co' &&
    !supabaseUrl.includes('placeholder')
  );
};

// Link de "repor palavra-passe" (fluxo implícito: #...&type=recovery). Lido antes de criar o cliente, que limpa o hash
// ao detetar a sessão; o evento PASSWORD_RECOVERY pode disparar antes de o AuthProvider subscrever.
export const OPENED_FROM_RECOVERY_LINK =
  typeof window !== 'undefined' && /(^#|&)type=recovery(&|$)/.test(window.location?.hash || '');

// Cliente Supabase Singleton
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
