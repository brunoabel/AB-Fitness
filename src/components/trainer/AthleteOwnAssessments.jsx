import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, ChevronDown, Ruler, X } from 'lucide-react';
import { useAuth } from '../../context';
import { canUseTrainerHub } from '../../services/trainerService';
import { getPhotoUrls, listAssessments } from '../../services/assessmentService';
import {
  CIRCUMFERENCE_SITES,
  PROTOCOLS,
  bodyMassIndex,
  waistHipRatio
} from '../../utils/bodyComposition';
import { leanMassKg } from './assessmentCompare';
import AssessmentCompareSheet from './AssessmentCompareSheet';
import { triggerHaptic } from '../../utils/audio';

const PHOTO_SLOT_LABELS = {
  front: 'Frente',
  side: 'Lado',
  back: 'Costas'
};

const fmtDate = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '';
  }
};

const fmtNum = (val, digits = 1) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return n.toFixed(digits).replace('.', ',');
};

/**
 * Vista só de leitura das avaliações físicas feitas pelo Personal Trainer, mostrada na secção Corpo do atleta.
 * Fica oculta se o atleta ainda não tiver avaliações registadas pelo PT.
 */
export default function AthleteOwnAssessments() {
  const { user } = useAuth();
  const userId = user?.id;
  const [loaded, setLoaded] = useState(false);
  const [assessments, setAssessments] = useState([]);
  const [photoUrls, setPhotoUrls] = useState({});
  const [expandedId, setExpandedId] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  useEffect(() => {
    if (!canUseTrainerHub(userId)) return undefined;
    let alive = true;
    listAssessments(userId)
      .then(async (res) => {
        if (!alive) return;
        const rows = res?.data || [];
        setAssessments(rows);
        if (rows.length > 0) {
          const urlsRes = await getPhotoUrls(rows);
          if (alive && urlsRes?.data) setPhotoUrls(urlsRes.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  if (!loaded || assessments.length === 0) return null;

  const latest = assessments[0];
  const latestLean = leanMassKg(latest);

  return (
    <section aria-label="Avaliação física do treinador" className="space-y-4 pb-6 border-b border-white/[0.08]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
            <Ruler className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
            <span>Avaliação física do treinador</span>
          </h3>
          <p className="text-[12px] text-zinc-400 tabular-nums mt-0.5">
            Última atualização a {fmtDate(latest.assessed_at)}
          </p>
        </div>

        {assessments.length >= 2 && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setCompareOpen(true);
            }}
            className="min-h-[38px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Comparar</span>
          </button>
        )}
      </div>

      {/* Destaque aberto da última avaliação */}
      <div className="py-4 border-y border-white/[0.08] grid grid-cols-3 divide-x divide-white/[0.08] text-center">
        <div className="px-2">
          <span className="font-display text-[22px] font-bold text-white tabular-nums tracking-[-0.025em] block">
            {latest.weight_kg != null ? `${fmtNum(latest.weight_kg)}` : '-'}
          </span>
          <span className="text-[11px] text-zinc-500 mt-0.5 block">kg peso</span>
        </div>
        <div className="px-2">
          <span className="font-display text-[22px] font-bold text-white tabular-nums tracking-[-0.025em] block">
            {latest.body_fat_pct != null ? `${fmtNum(latest.body_fat_pct)}%` : '-'}
          </span>
          <span className="text-[11px] text-zinc-500 mt-0.5 block">gordura</span>
        </div>
        <div className="px-2">
          <span className="font-display text-[22px] font-bold text-white tabular-nums tracking-[-0.025em] block">
            {latestLean != null ? `${fmtNum(latestLean)}` : '-'}
          </span>
          <span className="text-[11px] text-zinc-500 mt-0.5 block">kg magra</span>
        </div>
      </div>

      {/* Histórico detalhado com fotos privadas */}
      <div className="divide-y divide-white/[0.06]">
        {assessments.map((row) => {
          const isOpen = expandedId === row.id;
          const bmi = bodyMassIndex(row.weight_kg, row.height_cm);
          const whr = waistHipRatio(row.circumferences);
          const circEntries = Object.entries(row.circumferences || {}).filter(([, v]) => v > 0);
          const photoEntries = (['front', 'side', 'back']).filter((v) => row.photos?.[v] && photoUrls[row.photos[v]]);

          return (
            <div key={row.id} className="py-3 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setExpandedId(isOpen ? null : row.id);
                }}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span className="text-[14px] font-semibold text-white tabular-nums flex items-center gap-2 flex-wrap">
                  <span>{fmtDate(row.assessed_at)}</span>
                  {row.weight_kg != null && <span className="text-zinc-300">{fmtNum(row.weight_kg)} kg</span>}
                  {row.body_fat_pct != null && <span className="text-zinc-200">{fmtNum(row.body_fat_pct)}% G</span>}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                />
              </button>

              {isOpen && (
                <div className="pt-1 pl-3 border-l-2 border-white/[0.12] space-y-3 text-[12px]">
                  <div className="flex flex-wrap items-center gap-3 text-zinc-400 tabular-nums">
                    <span className="text-zinc-200 font-medium">
                      {PROTOCOLS[row.protocol]?.label || 'Peso e perímetros'}
                    </span>
                    {bmi != null && <span>IMC {fmtNum(bmi)}</span>}
                    {whr != null && <span>RCQ {fmtNum(whr, 2)}</span>}
                  </div>

                  {circEntries.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-200 tabular-nums">
                      {circEntries.map(([k, v]) => (
                        <span key={k}>
                          <span className="text-zinc-400">{CIRCUMFERENCE_SITES[k] || k}:</span> {fmtNum(v)} cm
                        </span>
                      ))}
                    </div>
                  )}

                  {row.notes && <p className="text-zinc-300 leading-relaxed">{row.notes}</p>}

                  {photoEntries.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {photoEntries.map((view) => {
                        const url = photoUrls[row.photos[view]];
                        return (
                          <button
                            key={view}
                            type="button"
                            onClick={() => setLightboxPhoto({ url, label: `${PHOTO_SLOT_LABELS[view]} · ${fmtDate(row.assessed_at)}` })}
                            className="relative aspect-[3/4] rounded-xl overflow-hidden bg-zinc-950 cursor-pointer"
                          >
                            <img src={url} alt={PHOTO_SLOT_LABELS[view]} className="w-full h-full object-cover" />
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-medium">
                              {PHOTO_SLOT_LABELS[view]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {compareOpen && assessments.length >= 2 && (
        <AssessmentCompareSheet
          assessments={assessments}
          photoUrls={photoUrls}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto da avaliação física"
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[110] bg-black/92 backdrop-blur-md flex items-center justify-center px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)] overflow-y-auto"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>{lightboxPhoto.label}</span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Fechar foto"
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-white/[0.1] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-950">
              <img src={lightboxPhoto.url} alt={lightboxPhoto.label} className="w-full h-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
