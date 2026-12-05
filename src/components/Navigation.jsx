import React from 'react';
import { Dumbbell, Footprints, UsersRound, CircleUserRound } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { triggerHaptic } from '../utils/audio';

const LIQUID_SPRING = { type: 'spring', stiffness: 440, damping: 30, mass: 0.85 };

export default function Navigation({ activeTab, onTabChange }) {
  const reducedMotion = useReducedMotion();

  // 4 destinos: treinar, correr, social, eu. Criar vive em Treino; Histórico e Admin no Perfil.
  const tabs = [
    { id: 'dashboard', label: 'Treino', icon: Dumbbell },
    { id: 'running', label: 'Corrida', icon: Footprints },
    { id: 'social', label: 'Amigos', icon: UsersRound },
    { id: 'profile', label: 'Perfil', icon: CircleUserRound },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] max-w-[390px] mx-auto z-40 lg:hidden"
    >
      <div className="glass-dock relative flex items-stretch justify-around h-[64px] rounded-full px-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <motion.button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              whileTap={reducedMotion ? undefined : { scale: 0.94 }}
              transition={LIQUID_SPRING}
              onClick={() => {
                onTabChange(tab.id);
                triggerHaptic(10);
              }}
              className="relative flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[52px] min-w-[48px] cursor-pointer select-none"
            >
              {isActive && (
                <motion.span
                  layoutId="liquid-tab-pill"
                  className="glass-lens absolute inset-1 rounded-full"
                  transition={reducedMotion ? { duration: 0 } : LIQUID_SPRING}
                />
              )}
              <motion.span
                animate={{ scale: isActive && !reducedMotion ? 1.04 : 1 }}
                transition={reducedMotion ? { duration: 0 } : LIQUID_SPRING}
                className="relative z-10 flex flex-col items-center gap-0.5"
              >
                <Icon
                  className={`w-[20px] h-[20px] ${isActive ? 'text-pro' : 'text-zinc-400'}`}
                  strokeWidth={isActive ? 2.1 : 1.75}
                  aria-hidden="true"
                />
                <span className={`text-[10px] font-medium leading-none tracking-tight ${isActive ? 'text-white font-semibold' : 'text-zinc-400'}`}>
                  {tab.label}
                </span>
              </motion.span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
