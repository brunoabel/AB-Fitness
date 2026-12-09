import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ProPaywallContext } from './proPaywallContextDef';
import { useAuth } from './useAuth';

const ProUpgradeSheet = lazy(() => import('../components/pro/ProUpgradeSheet'));
const loadWelcome = () => import('../components/pro/ProWelcome');
const ProWelcome = lazy(loadWelcome);
const ProExperience = lazy(() => import('../components/pro/experience/ProExperience'));

/** Um só sítio para a folha PRO e a apresentação (um de cada vez, sempre com saída). */
export function ProPaywallProvider({ children }) {
  const [state, setState] = useState(null);
  const stateRef = useRef(null);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  // Mudar a chave do AnimatePresence retira já o que estiver a sair, sem esperar pela animação de saída
  const [gen, setGen] = useState(0);
  const dropNow = useCallback(() => setGen((g) => g + 1), []);

  const openSheet = useCallback((reason = 'default', { preview = null } = {}) => setState({ kind: 'sheet', reason, preview }), []);
  const openExperience = useCallback(({ source = 'menu', initialScene = 0 } = {}) => setState({ kind: 'experience', source, initialScene }), []);
  // Fechar com o estado já vazio quer dizer que ficou um ecrã preso a meio da saída: retira-o
  const close = useCallback(() => {
    if (!stateRef.current) dropNow();
    setState(null);
  }, [dropNow]);
  // A celebração vive aqui (não no bloco de compra): quando o PRO ativa, o paywall troca de vista e desmontaria-a
  const [welcome, setWelcome] = useState(null);
  const celebrate = useCallback((name = '') => {
    setState(null);
    dropNow();
    setWelcome({ name });
  }, [dropNow]);
  useEffect(() => {
    if (state) loadWelcome().catch(() => {});
  }, [state]);
  // O PRO pode chegar segundos depois da compra (webhook): com o paywall aberto, celebra nessa altura
  const { isPro, user } = useAuth();
  const wasPro = useRef(isPro);
  useEffect(() => {
    if (isPro && !wasPro.current && state) celebrate(user?.user_metadata?.full_name);
    wasPro.current = isPro;
  }, [isPro, state, celebrate, user]);
  const value = useMemo(() => ({ openSheet, openExperience, close, celebrate }), [openSheet, openExperience, close, celebrate]);
  // Só em desenvolvimento: abrir a folha ou a apresentação pela consola para rever o desenho
  useEffect(() => {
    if (!import.meta.env?.DEV) return undefined;
    window.__abPro = value;
    return () => {
      delete window.__abPro;
    };
  }, [value]);

  return (
    <ProPaywallContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <AnimatePresence key={gen}>
          {state?.kind === 'sheet' && <ProUpgradeSheet key="pro-sheet" reason={state.reason} preview={state.preview} onClose={close} />}
          {state?.kind === 'experience' && <ProExperience key="pro-experience" source={state.source} initialScene={state.initialScene} onClose={close} />}
        </AnimatePresence>
      </Suspense>
      {/* Suspense próprio: se a celebração suspendesse o mesmo limite, o React escondia o paywall a meio da saída
          e ele ficava preso no ecrã, com o X sem efeito */}
      <Suspense fallback={null}>
        {welcome && <ProWelcome name={welcome.name} onDone={() => setWelcome(null)} />}
      </Suspense>
    </ProPaywallContext.Provider>
  );
}
