import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { triggerHaptic } from '../../../utils/audio';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Fita métrica com inércia, horizontal (peso) ou vertical (altura): segue o dedo 1:1, lança-se e desacelera,
 * e assenta sempre num passo inteiro. A fita inteira é desenhada uma vez e só se move com transform (60 fps).
 * Trabalha em passos desde `min`: valor = min + passo × `step`.
 */
export default function TapeRuler({
  value,
  min,
  max,
  step = 1,
  onChange,
  orientation = 'horizontal',
  px = 10,
  majorEvery = 10,
  labelEvery = 10,
  formatLabel = (v) => String(v),
  label,
  valueText
}) {
  const reduce = useReducedMotion();
  const vertical = orientation === 'vertical';
  const steps = Math.round((max - min) / step);
  const toSteps = (v) => Math.min(steps, Math.max(0, Math.round((v - min) / step)));

  const boxRef = useRef(null);
  const [size, setSize] = useState(0);
  const pos = useMotionValue(toSteps(value));
  const offset = useMotionValue(0);
  const last = useRef(toSteps(value));
  const drag = useRef(null);
  const raf = useRef(0);
  const anim = useRef(null);
  const lastHaptic = useRef(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Comprimento visível do contentor (o centro é onde fica a agulha)
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setSize(vertical ? entry.contentRect.height : entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [vertical]);

  // Posição contínua -> deslocamento da fita e valor discreto (com háptica a cada passo, mais firme nas marcas)
  useEffect(() => {
    const place = (p) => offset.set(vertical ? size / 2 - (steps - p) * px : size / 2 - p * px);
    place(pos.get());
    const unsub = pos.on('change', (p) => {
      place(p);
      const s = Math.min(steps, Math.max(0, Math.round(p)));
      if (s !== last.current) {
        last.current = s;
        onChangeRef.current?.(round2(min + s * step));
        const now = performance.now();
        if (now - lastHaptic.current > 28) {
          lastHaptic.current = now;
          triggerHaptic(s % majorEvery === 0 ? 12 : 4);
        }
      }
    });
    return unsub;
  }, [pos, offset, size, steps, px, vertical, min, step, majorEvery]);

  // Valor mudado por fora (unidade kg/lbs, teclado): reposiciona sem disparar onChange
  useEffect(() => {
    if (drag.current) return;
    const s = toSteps(value);
    if (s !== last.current) {
      last.current = s;
      pos.jump(s);
    }
    // toSteps depende só de min/step/steps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, min, step, steps]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const stopMotion = () => {
    cancelAnimationFrame(raf.current);
    anim.current?.stop();
  };
  const settle = () => {
    const target = Math.min(steps, Math.max(0, Math.round(pos.get())));
    anim.current = animate(pos, target, reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 40 });
  };
  const coord = (e) => (vertical ? e.clientY : e.clientX);

  const onPointerDown = (e) => {
    stopMotion();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { start: coord(e), pos: pos.get(), samples: [{ t: e.timeStamp, p: pos.get() }] };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const delta = (d.start - coord(e)) / px;
    let p = d.pos + delta;
    if (p < 0) p *= 0.35;
    else if (p > steps) p = steps + (p - steps) * 0.35;
    pos.set(p);
    d.samples.push({ t: e.timeStamp, p });
    if (d.samples.length > 6) d.samples.shift();
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const a = d.samples[0];
    const b = d.samples[d.samples.length - 1];
    let v = b.t > a.t ? (b.p - a.p) / (b.t - a.t) : 0; // passos por ms
    if (reduce || Math.abs(v) < 0.01) {
      settle();
      return;
    }
    v = Math.max(-0.6, Math.min(0.6, v));
    let prev = performance.now();
    const tick = (now) => {
      const dt = Math.min(32, now - prev);
      prev = now;
      const p = pos.get() + v * dt;
      v *= Math.pow(0.9955, dt);
      if (p <= 0 || p >= steps || Math.abs(v) < 0.004) {
        pos.set(Math.min(steps, Math.max(0, p)));
        settle();
        return;
      }
      pos.set(p);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const onKeyDown = (e) => {
    const up = e.key === 'ArrowRight' || e.key === 'ArrowUp';
    const down = e.key === 'ArrowLeft' || e.key === 'ArrowDown';
    if (!up && !down) return;
    e.preventDefault();
    stopMotion();
    const s = Math.min(steps, Math.max(0, Math.round(pos.get()) + (up ? 1 : -1)));
    anim.current = animate(pos, s, reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 42 });
  };

  const ticks = useMemo(() => {
    const out = [];
    for (let i = 0; i <= steps; i += 1) {
      const major = i % majorEvery === 0;
      const mid = !major && majorEvery % 2 === 0 && i % (majorEvery / 2) === 0;
      out.push({ i, major, mid, label: i % labelEvery === 0 ? formatLabel(round2(min + i * step)) : null });
    }
    return out;
    // formatLabel é estável por instância
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps, majorEvery, labelEvery, min, step]);

  return (
    <div
      ref={boxRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      aria-orientation={orientation}
      data-gesture-ignore
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={`relative overflow-hidden rounded-3xl bg-surface-2 border border-white/[0.07] touch-none select-none outline-none focus-visible:border-pro/60 ${
        vertical ? 'h-[300px] w-[104px] cursor-ns-resize' : 'h-[88px] w-full cursor-ew-resize'
      }`}
    >
      <motion.div
        aria-hidden="true"
        className="absolute will-change-transform"
        style={vertical ? { y: offset, left: 0, right: 0, top: 0, height: steps * px } : { x: offset, top: 0, bottom: 0, left: 0, width: steps * px }}
      >
        {ticks.map((t) =>
          vertical ? (
            <span key={t.i} className="absolute right-0 flex items-center gap-2" style={{ top: (steps - t.i) * px, transform: 'translateY(-50%)' }}>
              {t.label && <span className="text-[11px] font-semibold tabular-nums text-zinc-400">{t.label}</span>}
              <span className={`h-px ${t.major ? 'w-7 bg-zinc-300' : t.mid ? 'w-5 bg-zinc-500' : 'w-3 bg-zinc-600'}`} />
            </span>
          ) : (
            <span key={t.i} className="absolute bottom-0 flex flex-col items-center gap-1.5" style={{ left: t.i * px, transform: 'translateX(-50%)' }}>
              {t.label && <span className="text-[11px] font-semibold tabular-nums text-zinc-400">{t.label}</span>}
              <span className={`w-px ${t.major ? 'h-7 bg-zinc-300' : t.mid ? 'h-5 bg-zinc-500' : 'h-3 bg-zinc-600'}`} />
            </span>
          )
        )}
      </motion.div>

      {/* Agulha central e fade das pontas */}
      {vertical ? (
        <>
          <span aria-hidden="true" className="absolute left-2 right-2 top-1/2 -translate-y-1/2 h-[2px] rounded-full bg-pro shadow-[0_0_12px_var(--color-pro-glow)]" />
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-surface-2 to-transparent pointer-events-none" />
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-surface-2 to-transparent pointer-events-none" />
        </>
      ) : (
        <>
          <span aria-hidden="true" className="absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-[2px] rounded-full bg-pro shadow-[0_0_12px_var(--color-pro-glow)]" />
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-surface-2 to-transparent pointer-events-none" />
          <span aria-hidden="true" className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-surface-2 to-transparent pointer-events-none" />
        </>
      )}
    </div>
  );
}
