import React, { useEffect, useRef, useState } from 'react';
import { Dumbbell, Footprints, UsersRound, CircleUserRound } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { triggerHaptic } from '../utils/audio';
import { tr } from '../i18n/tr.js';

const LIQUID_SPRING = { type: 'spring', stiffness: 440, damping: 30, mass: 0.85 };

// 4 destinos: treinar, correr, social, eu. Criar vive em Treino; Histórico e Admin no Perfil.
const TABS = [
  { id: 'dashboard', label: tr('home:nav.treino'), icon: Dumbbell },
  { id: 'running', label: tr('home:nav.corrida'), icon: Footprints },
  { id: 'social', label: tr('home:nav.amigos'), icon: UsersRound },
  { id: 'profile', label: tr('home:nav.perfil'), icon: CircleUserRound }
];

/**
 * Barra flutuante. Além do toque, aceita arrastar o dedo ao longo dela (como a barra do iOS 26):
 * a lente segue o dedo de separador em separador, com háptica a cada mudança, e ao largar abre o escolhido.
 */
export default function Navigation({ activeTab, onTabChange }) {
  const reducedMotion = useReducedMotion();
  const dockRef = useRef(null);
  const scrubbed = useRef(false);
  const onChangeRef = useRef(onTabChange);
  const [hover, setHover] = useState(null);
  const shown = hover ?? activeTab;

  useEffect(() => {
    onChangeRef.current = onTabChange;
  }, [onTabChange]);

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return undefined;
    let s = null;
    const tabAt = (clientX) => {
      const r = el.getBoundingClientRect();
      const i = Math.floor(((clientX - r.left) / r.width) * TABS.length);
      return TABS[Math.max(0, Math.min(TABS.length - 1, i))].id;
    };
    const onStart = (e) => {
      if (e.touches.length !== 1) return;
      e.__pagerClaimed = true;
      s = { x: e.touches[0].clientX, active: false, current: null };
    };
    const onMove = (e) => {
      if (!s) return;
      const x = e.touches[0].clientX;
      if (!s.active && Math.abs(x - s.x) < 10) return;
      e.preventDefault();
      s.active = true;
      scrubbed.current = true;
      const id = tabAt(x);
      if (id !== s.current) {
        s.current = id;
        triggerHaptic(6);
        setHover(id);
      }
    };
    const onEnd = () => {
      if (s?.active && s.current) {
        triggerHaptic(10);
        onChangeRef.current(s.current);
      }
      s = null;
      setHover(null);
      // O click sintético que o iOS dispara depois de um toque arrastado não deve voltar a mudar
      setTimeout(() => {
        scrubbed.current = false;
      }, 350);
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return (
    <nav
      aria-label={tr('home:nav.navegacaoPrincipal')}
      className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] max-w-[390px] mx-auto z-40 lg:hidden"
    >
      <div ref={dockRef} className="glass-dock relative flex items-stretch justify-around h-[64px] rounded-full px-1.5 touch-none">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isShown = shown === tab.id;

          return (
            <motion.button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              whileTap={reducedMotion ? undefined : { scale: 0.94 }}
              transition={LIQUID_SPRING}
              onClick={() => {
                if (scrubbed.current) return;
                onTabChange(tab.id);
                triggerHaptic(10);
              }}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[52px] min-w-[48px] cursor-pointer select-none"
            >
              {isShown && (
                <motion.span
                  layoutId="liquid-tab-pill"
                  className="glass-lens absolute inset-1 rounded-full"
                  transition={reducedMotion ? { duration: 0 } : LIQUID_SPRING}
                />
              )}
              <motion.span
                animate={{ scale: isShown && !reducedMotion ? (hover ? 1.12 : 1.04) : 1 }}
                transition={reducedMotion ? { duration: 0 } : LIQUID_SPRING}
                className="relative z-10 flex flex-col items-center gap-0.5"
              >
                <Icon className={`w-[20px] h-[20px] ${isShown ? 'text-pro' : 'text-zinc-400'}`} strokeWidth={isShown ? 2.1 : 1.75} aria-hidden="true" />
                <span className={`text-[10px] font-medium leading-none tracking-tight ${isShown ? 'text-white font-semibold' : 'text-zinc-400'}`}>{tab.label}</span>
              </motion.span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
