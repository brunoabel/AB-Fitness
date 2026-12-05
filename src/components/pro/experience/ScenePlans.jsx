import React from 'react';
import { Check, Minus } from 'lucide-react';
import ProPlanPicker from '../ProPlanPicker';
import { COMPARISON_ROWS } from '../proCopy';

/** Cena 4: comparação calma, teste transparente e preço faturado em destaque. */
export default function ScenePlans({ offer, isPro, onClose, onActivated }) {
  const title = isPro
    ? 'O teu PRO está ativo'
    : offer.trialDays > 0
      ? `Experimenta ${offer.trialDays} dias, sem pagar nada.`
      : 'Treina com um plano que se ajusta a ti.';
  return (
    <div className="flex flex-col">
      <p className="text-micro uppercase tracking-wider text-zinc-400">{isPro ? 'AB Fitness PRO' : 'Escolhe o teu plano'}</p>
      <h1 className="mt-2 font-heading text-title-xl font-bold tracking-tight text-white">{title}</h1>

      <table className="mt-5 w-full text-[13px]">
        <caption className="sr-only">O que inclui cada plano</caption>
        <thead>
          <tr className="text-micro uppercase tracking-wider text-zinc-400">
            <th scope="col" className="text-left font-medium pb-2"><span className="sr-only">Funcionalidade</span></th>
            <th scope="col" className="w-16 font-medium pb-2">Grátis</th>
            <th scope="col" className="w-16 font-medium pb-2 text-white">PRO</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {COMPARISON_ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-2.5 pr-2 text-left font-normal text-zinc-200">{row.label}</th>
              <td className="text-center">
                {row.free ? <Check className="inline w-4 h-4 text-zinc-300" aria-label="Incluído" /> : <Minus className="inline w-4 h-4 text-zinc-600" aria-label="Não incluído" />}
              </td>
              <td className="text-center"><Check className="inline w-4 h-4 text-white" strokeWidth={2.5} aria-label="Incluído" /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6">
        <ProPlanPicker offer={offer} reason="pro_intro" onActivated={onActivated} onContinueFree={isPro ? undefined : onClose} />
      </div>
    </div>
  );
}
