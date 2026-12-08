import React, { useEffect, useState } from 'react';
import { useOverlay } from '../hooks/useOverlay';
import { X, Dumbbell } from 'lucide-react';
import { platesPerSide } from '../utils/strengthMetrics';
import { triggerHaptic } from '../utils/audio';
import NumberField from './ui/NumberField';
import { tr } from '../i18n/tr.js';

const PLATE_COLORS = {
  25: { bg: '#ef4444', text: '#ffffff', height: 110, width: 22 },
  20: { bg: '#3b82f6', text: '#ffffff', height: 110, width: 20 },
  15: { bg: '#eab308', text: '#000000', height: 95, width: 18 },
  10: { bg: '#10b981', text: '#ffffff', height: 80, width: 16 },
  5: { bg: '#f4f4f5', text: '#000000', height: 65, width: 14 },
  2.5: { bg: '#27272a', text: '#ffffff', height: 50, width: 12 },
  1.25: { bg: '#71717a', text: '#ffffff', height: 40, width: 10 }
};

export default function PlateCalculatorModal({ initialWeight = 60, onClose }) {
  useOverlay(onClose);
  const [targetWeight, setTargetWeight] = useState(() => Number(initialWeight) || 60);
  const [barWeight, setBarWeight] = useState(20);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const calc = platesPerSide(targetWeight, barWeight);

  const adjustWeight = (delta) => {
    triggerHaptic(8);
    setTargetWeight((prev) => Math.max(barWeight, +(prev + delta).toFixed(1)));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] animate-fadeIn"
      onClick={onClose}
    >
      <div 
        role="dialog"
        aria-modal="true"
        aria-label={tr('workout:plate.calculadoraDeAnilhas')}
        className="w-full max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-32px)] overflow-y-auto overscroll-contain bg-app rounded-t-3xl sm:rounded-2xl border border-white/[0.08] flex flex-col animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-accent/60 border border-accent-hover text-white flex items-center justify-center font-bold">
              <Dumbbell className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-50">
                {tr('workout:plate.calculadoraDeAnilhas')}
              </h3>
              <p className="text-[11px] text-zinc-400">
                {tr('workout:plate.distribuicaoExataPorCada')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('workout:plate.fecharCalculadoraDeAnilhas')}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[2]" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 space-y-5">
          {/* Escolha da Barra */}
          <div>
            <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1.5">
              {tr('workout:plate.pesoDaBarra')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { weight: 20, label: tr('workout:plate.t20KgOlimpica') },
                { weight: 15, label: tr('workout:plate.t15KgTecnica') },
                { weight: 10, label: tr('workout:plate.t10KgEz') }
              ].map((b) => (
                <button
                  key={b.weight}
                  type="button"
                  aria-pressed={barWeight === b.weight}
                  onClick={() => {
                    setBarWeight(b.weight);
                    triggerHaptic(10);
                  }}
                  className={`min-h-[44px] py-2 px-2 rounded-full text-xs font-bold transition-colors border cursor-pointer text-center ${
                    barWeight === b.weight
                      ? 'bg-accent text-white border-accent-hover'
                      : 'bg-surface text-zinc-300 border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Carga Alvo Total */}
          <div>
            <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block mb-1.5">
              {tr('workout:plate.cargaAlvoTotalBarra')}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={tr('workout:plate.diminuir5Kg')}
                onClick={() => adjustWeight(-5)}
                className="w-11 h-12 rounded-xl text-zinc-400 hover:text-white font-display font-semibold tabular-nums text-sm active:scale-90 transition-transform cursor-pointer"
              >
                −5
              </button>
              <button
                type="button"
                aria-label={tr('workout:plate.diminuir25Kg')}
                onClick={() => adjustWeight(-2.5)}
                className="w-11 h-12 rounded-xl text-zinc-400 hover:text-white font-display font-semibold tabular-nums text-xs active:scale-90 transition-transform cursor-pointer"
              >
                −2,5
              </button>

              <div className="flex-1 relative">
                <NumberField
                  inputMode="decimal"
                  step="0.5"
                  value={targetWeight}
                  onCommit={(val) => setTargetWeight(Math.max(barWeight, parseFloat(val) || barWeight))}
                  ariaLabel={tr('workout:plate.cargaAlvoKgMantem', { targetWeight: targetWeight })}
                  className="h-12"
                />
                <span className="absolute right-3 top-4 text-xs font-medium text-zinc-400 pointer-events-none">
                  {tr('workout:plate.kg')}
                </span>
              </div>

              <button
                type="button"
                aria-label={tr('workout:plate.aumentar25Kg')}
                onClick={() => adjustWeight(2.5)}
                className="w-11 h-12 rounded-xl text-zinc-400 hover:text-white font-display font-semibold tabular-nums text-xs active:scale-90 transition-transform cursor-pointer"
              >
                +2,5
              </button>
              <button
                type="button"
                aria-label={tr('workout:plate.aumentar5Kg')}
                onClick={() => adjustWeight(5)}
                className="w-11 h-12 rounded-xl text-zinc-400 hover:text-white font-display font-semibold tabular-nums text-sm active:scale-90 transition-transform cursor-pointer"
              >
                +5
              </button>
            </div>
          </div>

          {/* Desenho da Barra em SVG */}
          <div className="bg-app p-4 rounded-xl border border-white/[0.06]">
            <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2 text-center">
              {tr('workout:plate.visualizacaoPorLadoDa')}
            </div>

            <div className="h-32 flex items-center justify-center overflow-x-auto py-2">
              <svg width="340" height="120" viewBox="0 0 340 120" className="max-w-full" aria-hidden="true">
                {/* Colar da Barra */}
                <rect x="20" y="52" width="50" height="16" fill="#71717a" rx="2" />
                <rect x="65" y="30" width="12" height="60" fill="#a1a1aa" rx="2" />

                {/* Eixo da Manga da Barra */}
                <rect x="77" y="54" width="240" height="12" fill="#52525b" />

                {/* Anilhas Enfileiradas */}
                {calc?.plates && calc.plates.map((plateWeight, idx) => {
                  const cfg = PLATE_COLORS[plateWeight] || { bg: '#71717a', text: '#fff', height: 60, width: 14 };
                  // Posição x acumulada
                  let currentX = 82;
                  for (let i = 0; i < idx; i++) {
                    const prevCfg = PLATE_COLORS[calc.plates[i]] || { width: 14 };
                    currentX += prevCfg.width + 3;
                  }
                  const y = 60 - cfg.height / 2;

                  return (
                    <g key={idx}>
                      <rect
                        x={currentX}
                        y={y}
                        width={cfg.width}
                        height={cfg.height}
                        fill={cfg.bg}
                        rx="3"
                        stroke="#000"
                        strokeWidth="1"
                        opacity="0.95"
                      />
                      <text
                        x={currentX + cfg.width / 2}
                        y="64"
                        fill={cfg.text}
                        fontSize="9"
                        fontWeight="900"
                        textAnchor="middle"
                        transform={`rotate(-90 ${currentX + cfg.width / 2} 64)`}
                        letterSpacing="-0.5"
                      >
                        {plateWeight}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Resumo Textual */}
            <div className="text-center mt-2 border-t border-white/10 pt-2 text-xs">
              {calc?.plates && calc.plates.length > 0 ? (
                <div className="space-y-1">
                  <span className="font-bold text-zinc-100">
                    {tr('workout:plate.colocarPorLadoKg', { perSideKg: calc.perSideKg })}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono font-bold text-xs">
                    {calc.plates.map((p, i) => (
                      <span 
                        key={i} 
                        className="px-2 py-0.5 rounded text-[11px]"
                        style={{ backgroundColor: PLATE_COLORS[p]?.bg, color: PLATE_COLORS[p]?.text }}
                      >
                        {tr('workout:plate.kg2', { p })}
                      </span>
                    ))}
                  </div>
                  {calc.remainder > 0 && (
                    <p className="text-[11px] text-zinc-300 font-semibold mt-1">
                      {tr('workout:plate.avisoSobramKgNao', { remainder: calc.remainder })}
                    </p>
                  )}
                </div>
              ) : (
                <span className="text-zinc-400 font-medium">
                  {tr('workout:plate.apenasABarraSem', { barWeight })}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] py-3 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-sm transition-colors cursor-pointer"
          >
            {tr('workout:plate.entendido')}
          </button>
        </div>
      </div>
    </div>
  );
}
