import { useEffect, useState } from 'react';

/**
 * Data de "hoje" que acompanha o calendário: a app nativa fica viva em segundo plano durante dias, por isso
 * um `new Date()` lido uma vez ficava preso no dia em que a app abriu (a chama não apagava depois de um dia falhado).
 * Atualiza ao voltar à app e à meia-noite local.
 */
export function useToday() {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') setToday(new Date());
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  useEffect(() => {
    const next = new Date(today);
    next.setHours(24, 0, 1, 0);
    const timer = setTimeout(() => setToday(new Date()), Math.max(1000, next.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [today]);

  return today;
}
