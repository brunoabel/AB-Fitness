import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ProPaywallContext } from './proPaywallContextDef';

const ProUpgradeSheet = lazy(() => import('../components/pro/ProUpgradeSheet'));
const ProWelcome = lazy(() => import('../components/pro/ProWelcome'));
const ProExperience = lazy(() => import('../components/pro/experience/ProExperience'));

/** Um só sítio para a folha PRO e a apresentação (um de cada vez, sempre com saída). */
export function ProPaywallProvider({ children }) {
  const [state, setState] = useState(null);

  const openSheet = useCallback((reason = 'default', { preview = null } = {}) => setState({ kind: 'sheet', reason, preview }), []);
  const openExperience = useCallback(({ source = 'menu', initialScene = 0 } = {}) => setState({ kind: 'experience', source, initialScene }), []);
  const close = useCallback(() => setState(null), []);
  // A celebração vive aqui (não no bloco de compra): quando o PRO ativa, o paywall troca de vista e desmontaria-a
  const [welcome, setWelcome] = useState(null);
  const celebrate = useCallback((name = '') => {
    setState(null);
    setWelcome({ name });
  }, []);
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
        <AnimatePresence>
          {state?.kind === 'sheet' && <ProUpgradeSheet key="pro-sheet" reason={state.reason} preview={state.preview} onClose={close} />}
          {state?.kind === 'experience' && <ProExperience key="pro-experience" source={state.source} initialScene={state.initialScene} onClose={close} />}
        </AnimatePresence>
        {welcome && <ProWelcome name={welcome.name} onDone={() => setWelcome(null)} />}
      </Suspense>
    </ProPaywallContext.Provider>
  );
}
