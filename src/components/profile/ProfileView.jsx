import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Check, X, HandMetal, Share2 } from 'lucide-react';
import { useAuth } from '../../context';
import AthleteCard from '../social/AthleteCard';
import { Skeleton } from '../ui/Skeleton';
import { friendlyError } from '../ui/friendlyError';
import { canUseSocial, getMyCardStats, getMyProfile, listAthletePosts, updateMyProfile } from '../../services/socialService';
import { timeAgo } from '../social/ui';
import { isAthleteVerified, isAthleteCeo, isAthletePro } from '../../utils/userVerification';
import { triggerHaptic } from '../../utils/audio';
import { getWorkoutHistory, getRunsHistory, WORKOUT_HISTORY_EVENT } from '../../utils/storage';
import { getTopLifts } from '../../utils/bodyPortfolio';
import { computeStrengthEvolution } from '../../utils/strengthEvolution';
import { CARD_METRICS, buildCardMetrics, getCardTheme, readCardMetricIds, saveCardMetricIds } from '../../utils/profileCard';
import { renderProfileCardBlob } from '../../utils/profileCardExport';
import NewPostModal from '../social/NewPostModal';
import ProfileDashboard from './ProfileDashboard';
import { buildAthletePassContent, shareAthletePassStory } from '../../utils/athletePassCard';
import { avatarForDisplay, cacheAvatarImage, readProfileCache, writeProfileCache } from '../../utils/profileCache';
import { tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

const EditProfileSheet = lazy(() => import('../social/EditProfileSheet'));
const StrengthEvolution = lazy(() => import('./StrengthEvolution'));
const CardCustomizeSheet = lazy(() => import('./CardCustomizeSheet'));

/**
 * Separador Perfil: "Identidade & Carreira do Atleta".
 * Athlete Card de luxo com métricas consolidadas, seguido do painel unificado de carreira.
 */
export default function ProfileView() {
  const { user, isCeo, isAdmin, isPro } = useAuth();
  const userId = user?.id;
  const social = canUseSocial(userId);

  // Último perfil carregado: aparece logo, também sem rede (utils/profileCache.js)
  const [state, setState] = useState(() => {
    const cached = social ? readProfileCache(userId) : null;
    return cached
      ? { loaded: true, profile: cached.profile, stats: cached.stats, error: '' }
      : { loaded: !social, profile: null, stats: null, error: '' };
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [nowMs] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);
  const [newPostOpen, setNewPostOpen] = useState(false);
  const [printModeOpen, setPrintModeOpen] = useState(false);
  const [shareFormat, setShareFormat] = useState('story');
  const [exportingStory, setExportingStory] = useState(false);
  const [posts, setPosts] = useState([]);
  const [postNotice, setPostNotice] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);
  const [customizing, setCustomizing] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [metricIds, setMetricIds] = useState(() => readCardMetricIds());
  const [coverOverride, setCoverOverride] = useState(null);
  const [topLiftName, setTopLiftName] = useState(null);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    if (!social) return undefined;
    let alive = true;
    Promise.all([getMyProfile(userId), getMyCardStats()])
      .then(([p, st]) => {
        if (alive) {
          if (p?.data) {
            writeProfileCache(userId, p.data, st);
            cacheAvatarImage(userId, p.data.avatar_url);
          }
          // Sem rede o servidor não responde: fica o perfil que já estava no ecrã
          setState((prev) => ({
            loaded: true,
            profile: p?.data || prev.profile,
            stats: st || prev.stats,
            error: p?.error ? friendlyError(p.error, tr('profile:view.naoFoiPossivelCarregar')) : ''
          }));
        }
      })
      .catch((err) => {
        if (alive) {
          setState((prev) => ({
            ...prev,
            loaded: true,
            error: friendlyError(err, tr('profile:view.naoFoiPossivelCarregar'))
          }));
        }
      });
    return () => {
      alive = false;
    };
  }, [social, userId, reloadTick]);

  useEffect(() => {
    let alive = true;
    listAthletePosts(userId)
      .then(({ data }) => {
        if (alive && Array.isArray(data)) setPosts(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [userId, reloadTick]);

  useEffect(() => () => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!selectedPost && !printModeOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedPost) setSelectedPost(null);
        if (printModeOpen) setPrintModeOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPost, printModeOpen]);

  const flashPostNotice = (message) => {
    setPostNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setPostNotice(''), 3200);
  };

  // Sem perfil social (convidado ou offline): cartão local com nome da conta
  const fallbackProfile = {
    full_name: user?.user_metadata?.full_name || user?.email?.split('@')[0] || tr('profile:view.atleta'),
    avatar_url: user?.user_metadata?.avatar_url || null,
    cover_style: isCeo ? 'gold' : 'midnight',
    featured_stat: 'total_workouts'
  };
  const ceo = isCeo || isAthleteCeo(state.profile || fallbackProfile, user);
  const pro = isPro || isAthletePro(state.profile || fallbackProfile, user);
  const verified = isAthleteVerified(state.profile || fallbackProfile, user, isAdmin);
  // Foto: a cópia guardada no aparelho quando é a mesma (aparece sem rede); só para exibir, nunca para gravar
  const rawAvatarUrl = (state.profile || fallbackProfile).avatar_url;
  const displayAvatarUrl = useMemo(() => avatarForDisplay(userId, rawAvatarUrl), [userId, rawAvatarUrl]);
  const profile = {
    ...(state.profile || fallbackProfile),
    avatar_url: displayAvatarUrl,
    is_ceo: ceo,
    is_pro: pro,
    is_premium: pro,
    is_verified: verified,
    cover_style: coverOverride || state.profile?.cover_style || (ceo ? 'gold' : 'midnight')
  };

  // Estatísticas locais quando o servidor não as dá (convidado / offline)
  // Atualiza quando o histórico muda com o perfil aberto (importar treinos, concluir um treino)
  const [history, setHistory] = useState(() => getWorkoutHistory() || []);
  useEffect(() => {
    const onChange = () => setHistory(getWorkoutHistory() || []);
    window.addEventListener(WORKOUT_HISTORY_EVENT, onChange);
    return () => window.removeEventListener(WORKOUT_HISTORY_EVENT, onChange);
  }, []);
  const [runKm] = useState(() => (getRunsHistory() || []).reduce((a, run) => a + (Number(run.distanceKm) || 0), 0));
  const evolution90 = useMemo(() => computeStrengthEvolution(history, { windowDays: 90 }), [history]);
  const topLift = useMemo(() => getTopLifts(history, 1)[0] || null, [history]);
  useEffect(() => {
    if (!topLift) return undefined;
    let alive = true;
    import('../../data/exerciseMedia').then((m) => {
      const name = exerciseName(m.getCatalogEntry(topLift.exerciseId)?.name);
      if (alive && name) setTopLiftName(name.split(/\s+/).slice(0, 2).join(' '));
    }).catch(() => {});
    return () => {
      alive = false;
    };
  }, [topLift]);

  const localStats = useMemo(() => {
    const h = history;
    const monthAgo = nowMs - 30 * 86400000;
    const vol = h.filter((w) => new Date(w.completedAt || w.date || 0).getTime() >= monthAgo).reduce((a, w) => a + (Number(w.totalVolumeKg) || 0), 0);
    return { total_workouts: h.length, streak: null, monthly_volume_kg: vol };
  }, [history, nowMs]);
  const stats = state.stats || localStats;
  const canEdit = social && Boolean(state.profile);
  const passContent = buildAthletePassContent({
    profile: { ...profile, username: state.profile?.username },
    stats
  });
  const cardExtra = useMemo(
    () => ({
      strengthGainPct: evolution90.ready ? evolution90.totalGainPct : null,
      topLift: topLift ? { name: topLiftName, e1RM: topLift.e1RM } : null,
      runKm
    }),
    [evolution90, topLift, topLiftName, runKm]
  );
  const cardMetrics = useMemo(() => buildCardMetrics(metricIds, stats, cardExtra), [metricIds, stats, cardExtra]);
  const theme = getCardTheme(profile.cover_style);

  const handleShareStory = async (format = 'story') => {
    if (exportingStory) return;
    triggerHaptic(14);
    setExportingStory(true);
    try {
      const blob = await renderProfileCardBlob({
        profile: { ...profile, username: state.profile?.username },
        metrics: cardMetrics,
        theme,
        rankLabel: ceo ? '' : passContent.rank?.label || '',
        evolution: evolution90,
        format
      });
      await shareAthletePassStory(blob, { username: state.profile?.username || '' });
    } catch (err) {
      console.warn('Erro ao gerar Story do perfil:', err);
    } finally {
      setExportingStory(false);
    }
  };

  const handleSaveCard = async ({ coverStyle, metricIds: nextIds }) => {
    setSavingCard(true);
    const ids = saveCardMetricIds(nextIds);
    setMetricIds(ids);
    setCoverOverride(coverStyle);
    if (canEdit) {
      // A primeira métrica que o servidor conhece fica em destaque para os amigos
      const featured = ids.find((id) => CARD_METRICS.find((m) => m.id === id)?.server);
      const { data } = await updateMyProfile(userId, {
        cover_style: coverStyle,
        ...(featured ? { featured_stat: featured } : {})
      });
      if (data) setState((st) => ({ ...st, profile: { ...st.profile, ...data } }));
    }
    setSavingCard(false);
    setCustomizing(false);
  };

  const renderPosts = () => (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => {
          triggerHaptic(10);
          setNewPostOpen(true);
        }}
        className="w-full min-h-[48px] rounded-full bg-primary text-app font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
      >
        <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
        {tr('profile:view.publicarFoto')}
      </button>
      {posts.length === 0 ? (
        <p className="text-sm text-zinc-400 py-6 text-center">{tr('profile:view.asFotosQuePublicares')}</p>
      ) : (
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {posts.map((post) => (
            <motion.button
              key={post.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                triggerHaptic(8);
                setSelectedPost(post);
              }}
              aria-label={post.caption ? tr('profile:view.abrirFoto', { caption: post.caption }) : tr('profile:view.abrirPublicacaoNoClube')}
              className="relative aspect-square rounded-xl overflow-hidden bg-zinc-950 cursor-pointer touch-manipulation group"
            >
              <img
                src={post.image_url}
                alt={post.caption || tr('profile:view.fotoPublicadaNoClube')}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {Number(post.respect_count) > 0 && (
                <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-bold text-white tabular-nums">
                  <HandMetal className="w-2.5 h-2.5" aria-hidden="true" />
                  {post.respect_count}
                </span>
              )}
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <section aria-label={tr('profile:view.perfilDoAtleta')} className="relative overflow-hidden space-y-4">
      {/* Aura ambiente: o tom do skin do cartão dissolve-se suavemente no preto, sem caixa */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-[320px] pointer-events-none -z-10"
        style={{ background: `radial-gradient(ellipse 80% 100% at 50% 0%, ${theme.top}, transparent 70%)` }}
      />

      <div className="relative max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 space-y-3">
        {/* Cartão de Identidade do Atleta (Design Apple Design Award) */}
        {state.loaded ? (
          <AthleteCard
            profile={{ ...profile, username: state.profile?.username }}
            stats={stats}
            metrics={cardMetrics}
            // Cartão animado (PRO): uma passagem de brilho metálico ao abrir o perfil
            sheen={isPro ? 'sweep' : null}
            onCustomize={() => {
              triggerHaptic(8);
              setCustomizing(true);
            }}
            onOpenPrintMode={() => {
              triggerHaptic(10);
              setPrintModeOpen(true);
            }}
          />
        ) : (
          <Skeleton className="h-[220px] rounded-3xl" />
        )}

        {/* Erro de sincronização do perfil (ex.: sem ligação) com dados locais ativos */}
        {state.error && (
          <div role="alert" className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-surface border border-white/[0.08] text-xs text-zinc-300">
            <span>{state.error}</span>
            <button
              type="button"
              onClick={() => {
                setState((prev) => ({ ...prev, error: '' }));
                setReloadTick((n) => n + 1);
              }}
              className="shrink-0 min-h-[44px] px-2 font-semibold text-white hover:underline cursor-pointer"
            >
              {tr('profile:view.tentarDeNovo')}
            </button>
          </div>
        )}

        {/* Convite discreto para definir @username caso ainda não tenha */}
        {canEdit && !state.profile?.username && (
          <div className="flex items-center justify-between gap-3 py-2 px-1 border-b border-white/[0.06] text-xs">
            <span className="text-zinc-400">
              <Trans i18nKey="profile:view.escolheUmC0Username" components={{ c0: <strong className="text-white" /> }} />
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setEditing(true);
              }}
              className="shrink-0 font-bold text-white hover:underline cursor-pointer"
            >
              {tr('profile:view.criarUsername')}
            </button>
          </div>
        )}

        {/* Evolução de força do corpo inteiro */}
        <div className="pt-8">
          <Suspense fallback={<Skeleton className="h-[360px] rounded-3xl" />}>
            <StrengthEvolution history={history} />
          </Suspense>
        </div>

        {/* Feedback imediato ao publicar foto a partir do Perfil */}
        <AnimatePresence>
          {postNotice && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.07] border border-white/[0.12] text-xs font-semibold text-white"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{postNotice}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Painel: calendário, sessões, exercícios, medalhas, corpo e publicações */}
        <div className="pt-8 pb-10">
          <ProfileDashboard history={history} postsCount={posts.length} renderPosts={renderPosts} />
        </div>
      </div>

      <AnimatePresence>
        {newPostOpen && (
          <NewPostModal
            isOpen={newPostOpen}
            onClose={() => setNewPostOpen(false)}
            userId={userId}
            profile={profile}
            onPostCreated={(createdPost) => {
              if (createdPost) {
                setPosts((prev) => [createdPost, ...prev.filter((p) => p.id !== createdPost.id)]);
              } else {
                listAthletePosts(userId).then(({ data }) => {
                  if (Array.isArray(data)) setPosts(data);
                });
              }
              flashPostNotice(tr('profile:view.fotoPublicada'));
            }}
          />
        )}

        {selectedPost && (
          <motion.div
            key="profile-post-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={tr('profile:view.detalheDaPublicacao')}
            onClick={() => setSelectedPost(null)}
            className="fixed inset-0 z-[92] bg-black/92 backdrop-blur-md flex items-center justify-center px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)] overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>{timeAgo(selectedPost.created_at)}</span>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  aria-label={tr('profile:view.fecharFoto')}
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-full hover:bg-white/[0.08] text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <div className="w-full aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-950">
                <img
                  src={selectedPost.image_url}
                  alt={selectedPost.caption || tr('profile:view.fotoPublicadaNoClube')}
                  className="w-full h-full object-cover"
                />
              </div>
              {selectedPost.caption && (
                <p className="text-[14px] text-zinc-100 leading-relaxed">{selectedPost.caption}</p>
              )}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 tabular-nums">
                <HandMetal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {Number(selectedPost.respect_count) > 0
                    ? `${selectedPost.respect_count} ${selectedPost.respect_count === 1 ? 'respect' : 'respects'}`
                    : tr('profile:view.semRespectsAinda')}
                </span>
              </div>
            </div>
          </motion.div>
        )}

        {editing && state.profile && (
          <Suspense key="edit" fallback={null}>
            <EditProfileSheet
              userId={userId}
              profile={state.profile}
              stats={state.stats}
              onClose={() => setEditing(false)}
              onSaved={(p) => {
                setState((s) => ({ ...s, profile: { ...p, privacy_settings: { ...s.profile.privacy_settings, ...p.privacy_settings } } }));
                setEditing(false);
              }}
            />
          </Suspense>
        )}

        {customizing && (
          <Suspense key="customize-card" fallback={null}>
            <CardCustomizeSheet
              profile={{ ...profile, username: state.profile?.username }}
              stats={stats}
              extra={cardExtra}
              metricIds={metricIds}
              saving={savingCard}
              onSave={handleSaveCard}
              onEditProfile={canEdit ? () => {
                setCustomizing(false);
                setEditing(true);
              } : undefined}
              onClose={() => setCustomizing(false)}
            />
          </Suspense>
        )}

        {printModeOpen && (
          <motion.div
            key="print-showcase"
            role="dialog"
            aria-modal="true"
            aria-label={tr('profile:view.partilharCartao')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black flex flex-col items-center justify-center px-5 pt-[calc(env(safe-area-inset-top,0px)+24px)] pb-[calc(env(safe-area-inset-bottom,0px)+24px)] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setPrintModeOpen(false)}
              className="absolute top-[max(env(safe-area-inset-top,0px),16px)] right-4 min-w-[44px] min-h-[44px] rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white flex items-center justify-center cursor-pointer transition-colors"
              aria-label={tr('profile:view.fecharModoPrint')}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="w-full max-w-md space-y-6">
              <div className="text-center space-y-1">
                <p className="font-heading text-section font-semibold text-white">{tr('profile:view.partilharCartao')}</p>
                <p className="text-xs text-zinc-400">{tr('profile:view.tiraPrintOuExporta')}</p>
              </div>

              <AthleteCard
                profile={{ ...profile, username: state.profile?.username }}
                stats={stats}
                metrics={cardMetrics}
                showcase
              />

              <div className="text-center text-xs text-zinc-400">
                {passContent.handle ? (
                  <span>
                    <Trans i18nKey="profile:view.procuraC0C0Ou" values={{ handle: passContent.handle }} components={{ c0: <strong className="text-white" />, c1: <strong className="text-white" /> }} />
                  </span>
                ) : (
                  <span><Trans i18nKey="profile:view.treinaComPrecisaoEm" components={{ c0: <strong className="text-white" /> }} /></span>
                )}
              </div>

              <div className="space-y-3 pt-2">
                <div
                  role="radiogroup"
                  aria-label={tr('profile:view.formatoDoCartao')}
                  className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface border border-white/[0.08]"
                >
                  {[
                    { id: 'story', label: tr('profile:view.story916') },
                    { id: 'feed', label: tr('profile:view.feed45') }
                  ].map((opt) => {
                    const active = shareFormat === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          triggerHaptic(8);
                          setShareFormat(opt.id);
                        }}
                        className={`min-h-[44px] rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          active ? 'bg-accent text-white border border-accent-hover' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={exportingStory}
                  onClick={() => handleShareStory(shareFormat)}
                  className="w-full min-h-[48px] rounded-full bg-primary text-app hover:bg-zinc-200 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>{exportingStory ? tr('profile:view.aGerar') : tr('profile:view.partilhar')}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
