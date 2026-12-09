import React from 'react';
import { BookOpen, ShieldCheck } from 'lucide-react';
import ABLogo from './ABLogo';
import { tr } from '../i18n/tr.js';

export default function Footer({ onOpenGuide }) {
  return (
    <footer className="w-full max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 py-8 text-center text-xs text-zinc-400 space-y-3 transition-colors border-t border-white/[0.06] mt-8">
      <div className="flex items-center justify-center gap-2">
        <ABLogo size={24} showText={false} />
        <span className="text-zinc-100 font-bold tracking-wider text-[11px] uppercase">
          {tr('common:footer.abFitness')}
        </span>
      </div>

      <p className="text-zinc-400 font-normal text-[11px] max-w-sm mx-auto leading-relaxed">
        {tr('common:footer.biomecanicaAplicadaSobrecargaProgressiva')}
      </p>

      {onOpenGuide && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 hover:text-white font-medium px-3 py-1.5 rounded-full border border-white/[0.08] hover:border-white/[0.16] active:scale-[0.97] transition-[color,border-color,transform] duration-150 ease-out cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-zinc-400 stroke-[1.75]" />
            <span>{tr('common:footer.consultarManuaisTecnicosDo')}</span>
          </button>
        </div>
      )}

      <nav aria-label={tr('common:footer.documentosLegaisEApoio')} className="pt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px]">
        <a href="/termos" className="text-zinc-400 hover:text-white underline underline-offset-2">{tr('common:footer.termos')}</a>
        <a href="/privacidade" className="text-zinc-400 hover:text-white underline underline-offset-2">{tr('common:footer.privacidade')}</a>
        <a href="/aviso-medico" className="text-zinc-400 hover:text-white underline underline-offset-2">{tr('common:footer.avisoMedico')}</a>
        <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="text-zinc-400 hover:text-white underline underline-offset-2">{tr('common:footer.livroDeReclamacoes')}</a>
        <a href="https://www.cicap.pt" target="_blank" rel="noopener noreferrer" className="text-zinc-400 hover:text-white underline underline-offset-2">{tr('common:footer.litigiosCicap')}</a>
      </nav>

      {/* Assinatura de Autoria */}
      <div className="pt-2 text-[11px] text-zinc-500 font-normal flex items-center justify-center gap-1">
        <span>{tr('common:footer.desenvolvidoPor')}</span>
        <strong className="text-zinc-300 font-semibold">
          {tr('common:footer.brunoAbelStudio')}
        </strong>
      </div>

      <div className="text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 stroke-[1.8]" />
        <span>{tr('common:footer.dadosEMetricasProtegidos')}</span>
      </div>
    </footer>
  );
}
