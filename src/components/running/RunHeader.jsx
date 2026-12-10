import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { saveVoiceCuesPreference } from '../../utils/speech';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

/** Cabeçalho editorial da Corrida: limpo, sem jargões nem cartões repetidos. */
export default function RunHeader({
  gpsAccuracy,
  gpsErrorCode,
  handlePrewarmGps,
  isGpsWarmedUp,
  isSimulation,
  permissionState,
  sessionStatus,
  setVoiceEnabled,
  voiceEnabled
}) {
  const gpsBlocked = permissionState === 'denied' || gpsErrorCode === 'DENIED' || gpsErrorCode === 'COARSE';
  const gpsReady = isGpsWarmedUp || (gpsAccuracy !== null && gpsAccuracy <= 25);

  const statusDot = isSimulation
    ? 'bg-accent-hover'
    : gpsBlocked
      ? 'bg-red-500'
      : gpsReady
        ? 'bg-emerald-400'
        : 'bg-zinc-500';

  const statusText = isSimulation
    ? tr('running:sessionHelpers.passadeira')
    : gpsBlocked
      ? tr('running:header.semGps')
      : gpsReady
        ? tr('system:run.gpsReady')
        : 'GPS';

  return (
    <header className="flex items-center justify-between gap-4">
      <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em]">
        {tr('running:header.corrida')}
      </h1>

      <div className="flex items-center gap-2 shrink-0">
        {sessionStatus === 'idle' && (
          <button
            type="button"
            onClick={() => {
              if (!isSimulation && handlePrewarmGps) {
                triggerHaptic(8);
                handlePrewarmGps();
              }
            }}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-zinc-300 transition-colors cursor-pointer"
            title={isSimulation ? tr('running:header.modoPassadeiraAtivo') : tr('running:header.verificarSinalDeLocalizacao')}
          >
            <span className={`w-2 h-2 rounded-full ${statusDot}`} aria-hidden="true" />
            <span>{statusText}</span>
          </button>
        )}

        <button
          type="button"
          aria-pressed={voiceEnabled}
          onClick={() => {
            const next = !voiceEnabled;
            setVoiceEnabled(next);
            saveVoiceCuesPreference(next);
            triggerHaptic(10);
          }}
          className={`min-h-[44px] min-w-[44px] rounded-full border transition-[background-color,border-color,color,transform] duration-150 ease-out flex items-center justify-center cursor-pointer active:scale-95 ${
            voiceEnabled
              ? 'bg-accent text-white border-accent-hover'
              : 'bg-transparent text-zinc-400 hover:text-white border-white/[0.08]'
          }`}
          aria-label={voiceEnabled ? tr('running:header.desativarVozDoTreinador') : tr('running:header.ativarVozDoTreinador')}
          title={voiceEnabled ? tr('running:header.vozNosFonesLigada') : tr('running:header.vozNosFonesDesligada')}
        >
          {voiceEnabled ? <Volume2 className="w-4 h-4 stroke-[2]" aria-hidden="true" /> : <VolumeX className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
