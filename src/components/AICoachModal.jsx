import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { AnimatePresence } from 'motion/react';
import { RotateCcw, Send, X } from 'lucide-react';
import CoachAvatar from './coach/CoachAvatar';
import CoachChatMessage from './coach/CoachChatMessage';
import CoachIntro from './coach/CoachIntro';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { friendlyError } from './ui/friendlyError';
import { useAuth } from '../context';
import { sendMessageToCoach } from '../services/abCoach/coachService';
import { toAppWorkout } from '../services/abCoach/adapter';
import { generateAndShareWorkoutCard } from '../utils/shareCard';
import { saveCustomWorkout, getSavedUserProfile } from '../utils/storage';
import { triggerHaptic } from '../utils/audio';
import { hasAiConsent, setAiConsent, AI_CONSENT_PROVIDER } from '../utils/aiConsent';

const STORAGE_CHAT_KEY = 'ab_fitness_coach_chat_v1';
import { trackFunnel } from '../services/funnelEvents';
const ProUpgradeSheet = lazy(() => import('./pro/ProUpgradeSheet'));

export default function AICoachModal({
  isOpen,
  onClose,
  onStartWorkout,
  onViewExercise,
  onOpenAuth,
  onSaveToSchedule
}) {
  const { user, isGuest, hasProAccess } = useAuth();
  // Contador do plano gratuito (quota v2: 3 conversas por semana), lido do servidor ao abrir e depois de cada resposta
  const [usage, setUsage] = useState(null);
  const [usageTick, setUsageTick] = useState(0);
  useEffect(() => {
    if (!isOpen || isGuest || hasProAccess || !user?.id) return undefined;
    let alive = true;
    import('../lib/supabase')
      .then(({ supabase }) => supabase?.rpc('get_ab_coach_usage'))
      .then((res) => {
        const row = Array.isArray(res?.data) ? res.data[0] : null;
        if (alive && row && !row.is_pro) setUsage(row);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isOpen, isGuest, hasProAccess, user?.id, usageTick]);
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CHAT_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false); // false | 'coach_limit' | 'extra_workouts'
  const [savedWorkouts, setSavedWorkouts] = useState({});
  const [scheduledWorkouts, setScheduledWorkouts] = useState({});
  const [showDayPickerIndex, setShowDayPickerIndex] = useState(null);
  const [expandedCards, setExpandedCards] = useState({});
  const [toastMessage, setToastMessage] = useState(null);
  const [activeSwap, setActiveSwap] = useState(null);
  const [isSharing, setIsSharing] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [aiConsent, setAiConsentState] = useState(() => hasAiConsent());
  const [pendingConsentText, setPendingConsentText] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!confirmClearChat) return undefined;
    const t = setTimeout(() => setConfirmClearChat(false), 3500);
    return () => clearTimeout(t);
  }, [confirmClearChat]);

  useEffect(() => {
    if (!isLoading) return undefined;
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % 3);
    }, 900);
    return () => clearInterval(interval);
  }, [isLoading]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(messages));
    } catch (err) {
      console.warn('Erro ao guardar histórico do AB Coach:', err);
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [messages, isOpen, isLoading]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 200);
    }
  }, [isOpen]);

  const showToast = (text) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleClearHistory = () => {
    if (!confirmClearChat) {
      triggerHaptic(8);
      setConfirmClearChat(true);
      return;
    }
    triggerHaptic(15);
    setConfirmClearChat(false);
    setMessages([]);
    localStorage.removeItem(STORAGE_CHAT_KEY);
    showToast('Conversa reiniciada.');
  };

  const handleSend = async (textToSend, baseMessages = messages, { consented = aiConsent } = {}) => {
    const text = (textToSend || inputText).trim();
    if (!text || isLoading) return;
    // Primeira conversa: pedir autorização antes de enviar dados ao fornecedor de IA
    if (!consented) {
      setPendingConsentText(text);
      return;
    }

    triggerHaptic(10);
    setInputText('');

    const newMessages = [...baseMessages, { role: 'user', content: text }];
    setMessages(newMessages);
    setLoadingStep(0);
    setIsLoading(true);

    try {
      const perfil = getSavedUserProfile();
      const response = await sendMessageToCoach(newMessages, perfil);

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: response.mensagem || 'Aqui está a tua prescrição biomecânica:',
          treino: response.treino || null,
          ...(response.limit === 'extra_workouts' ? { isQuotaError: true, quotaIsPro: false, quotaReason: 'extra_workouts' } : {}),
          timestamp: new Date().toISOString()
        }
      ]);
      if (response.limit === 'extra_workouts') trackFunnel('limit_hit', { reason: 'extra_workouts' });
      triggerHaptic(20);
    } catch (err) {
      console.error('Erro na conversa com AB Coach:', err);
      const rawError = err?.message || '';
      const isQuotaError = err?.code === 'COACH_QUOTA';
      if (isQuotaError && !err.isPro) trackFunnel('limit_hit', { reason: 'coach_limit' });
      const isAuthError = !isQuotaError && (rawError.includes('conectado') || rawError.includes('login') || rawError.includes('sessão'));
      const errorText = isQuotaError
        ? rawError || 'Atingiste o limite de mensagens do AB Coach.'
        : friendlyError(err, 'Não foi possível ligar ao AB Coach. Tenta de novo.');

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: isAuthError
            ? 'O AB Coach com Inteligência Artificial requer que tenhas sessão iniciada na tua conta AB Fitness para gerar treinos exclusivos.'
            : errorText,
          isError: true,
          isAuthError,
          isQuotaError,
          quotaIsPro: Boolean(err.isPro),
          timestamp: new Date().toISOString()
        }
      ]);
      triggerHaptic(30);
    } finally {
      setIsLoading(false);
      setUsageTick((n) => n + 1);
    }
  };

  const handleRetryLastMessage = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUserMsg || !lastUserMsg.content || isLoading) return;

    const base = [...messages];
    if (base.length && base[base.length - 1].isError) base.pop();
    if (base.length && base[base.length - 1] === lastUserMsg) base.pop();
    handleSend(lastUserMsg.content, base);
  };

  const handleStartGeneratedWorkout = (treinoIA) => {
    if (!treinoIA) return;
    triggerHaptic(20);
    const appWorkout = toAppWorkout(treinoIA);
    if (appWorkout && onStartWorkout) {
      onStartWorkout(appWorkout);
      onClose();
    }
  };

  const handleSaveToMyWorkouts = (treinoIA, msgIndex) => {
    if (!treinoIA) return;
    triggerHaptic(15);
    const appWorkout = toAppWorkout(treinoIA);
    if (appWorkout) {
      saveCustomWorkout(appWorkout);
      setSavedWorkouts((prev) => ({ ...prev, [msgIndex]: true }));
      showToast('Treino guardado com sucesso na secção "Criar Treino"!');
    }
  };

  const handleAssignToDay = (treinoIA, dayNumber, dayLabel, msgIndex) => {
    if (!treinoIA || !onSaveToSchedule) return;
    triggerHaptic(15);
    const appWorkout = toAppWorkout(treinoIA);
    onSaveToSchedule(dayNumber, appWorkout);
    setScheduledWorkouts((prev) => ({ ...prev, [msgIndex]: dayLabel }));
    setShowDayPickerIndex(null);
    showToast(`Treino associado a ${dayLabel} no cronograma!`);
  };

  const toggleCardExpansion = (msgIndex) => {
    setExpandedCards((prev) => ({
      ...prev,
      [msgIndex]: !prev[msgIndex]
    }));
  };

  const handleSwapExercise = (msgIndex, exIndex, newEx) => {
    triggerHaptic(15);
    setMessages((prev) => {
      const updated = [...prev];
      const targetMsg = { ...updated[msgIndex] };
      if (!targetMsg.treino || !targetMsg.treino.exercicios) return prev;

      const newExercicios = [...targetMsg.treino.exercicios];
      const oldEx = newExercicios[exIndex];

      newExercicios[exIndex] = {
        ...oldEx,
        id: newEx.id,
        nome: newEx.nome,
        grupo: newEx.grupo || oldEx.grupo,
        porcao: newEx.porcao || oldEx.porcao,
        dica: newEx.dica || oldEx.dica
      };

      targetMsg.treino = {
        ...targetMsg.treino,
        exercicios: newExercicios
      };

      updated[msgIndex] = targetMsg;
      return updated;
    });

    setActiveSwap(null);
    showToast(`Exercício substituído por ${newEx.nome}!`);
  };

  const handleShareCard = async (treinoIA) => {
    if (!treinoIA) return;
    setIsSharing(true);
    triggerHaptic(15);
    try {
      const userProfile = getSavedUserProfile();
      const athleteName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || userProfile?.name || 'Atleta AB';

      await generateAndShareWorkoutCard({
        workout: treinoIA,
        athleteName,
        dateStr: new Date().toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }),
        coachNote: treinoIA.observacoes || 'Prescrição biomecânica oficial AB Fitness'
      });
      showToast('Cartão de treino gerado com sucesso!');
    } catch (err) {
      console.warn('Erro ao partilhar:', err);
      showToast('Não foi possível partilhar o cartão no momento.');
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <ModalBackdrop key="modal" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
          <ModalPanel
            onClose={onClose}
            ariaLabel="AB Coach IA"
            className="w-full sm:max-w-2xl bg-app rounded-t-3xl sm:rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col h-[min(94dvh,calc(100dvh-env(safe-area-inset-top,0px)-12px))] sm:h-[86dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-app border-b border-white/[0.06] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CoachAvatar size={40} alt="" />
                <div>
                  <h2 className="text-sm font-bold tracking-tight text-zinc-50 flex items-center gap-1.5">
                    AB Coach
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent/60 text-white border border-accent-hover">
                      IA
                    </span>
                  </h2>
                  <p className="text-[11px] text-zinc-400 font-normal">
                    Consultoria Biomecânica & Prescrição
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    title="Limpar conversa"
                    aria-label={confirmClearChat ? 'Confirmar limpar conversa' : 'Limpar conversa'}
                    className={`tap-44 p-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      confirmClearChat
                        ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                    }`}
                  >
                    {confirmClearChat ? 'Confirmar limpar?' : <RotateCcw className="w-4 h-4 stroke-[1.8]" aria-hidden="true" />}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    onClose();
                  }}
                  title="Fechar"
                  aria-label="Fechar"
                  className="tap-44 p-2 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 stroke-[1.8]" aria-hidden="true" />
                </button>
              </div>
            </div>

            {toastMessage && (
              <div className="p-2 text-center text-xs font-semibold bg-surface-2 text-white border-b border-accent-hover/60 animate-fadeIn">
                {toastMessage}
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
              <CoachIntro {...{ handleSend, messages }} />

              {messages.map((msg, idx) => (
                <CoachChatMessage
                  key={idx}
                  activeSwap={activeSwap}
                  canSchedule={Boolean(onSaveToSchedule)}
                  isExpanded={Boolean(expandedCards[idx])}
                  isLoading={isLoading}
                  isSaved={Boolean(savedWorkouts[idx])}
                  isSharing={isSharing}
                  msg={msg}
                  msgIndex={idx}
                  onAssignToDay={handleAssignToDay}
                  onClose={onClose}
                  onOpenAuth={onOpenAuth}
                  onRetry={handleRetryLastMessage}
                  onUpgrade={() => setShowUpgrade(msg.quotaReason || 'coach_limit')}
                  onSaveToWorkouts={handleSaveToMyWorkouts}
                  onShareCard={handleShareCard}
                  onStartWorkout={handleStartGeneratedWorkout}
                  onSwapExercise={handleSwapExercise}
                  onToggleDayPicker={setShowDayPickerIndex}
                  onToggleExpand={toggleCardExpansion}
                  onToggleSwap={setActiveSwap}
                  onViewExercise={onViewExercise}
                  scheduledDayLabel={scheduledWorkouts[idx]}
                  showDayPicker={showDayPickerIndex === idx}
                />
              ))}

              {isLoading && (
                <div className="flex gap-2.5 items-center text-zinc-500 text-xs py-2 animate-fadeIn">
                  <img src="/coach/ab-coach-thinking-128.jpg" alt="" width={28} height={28} className="w-7 h-7 rounded-full object-cover border border-white/[0.08] shrink-0" />
                  <div className="bg-surface-2 px-3.5 py-2 rounded-2xl border border-accent-hover/50 flex items-center gap-2">
                    <div className="flex gap-1 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-hover animate-pulse" />
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    </div>
                    <span className="text-zinc-200 font-medium tracking-tight">
                      {loadingStep === 0 && 'A ler o teu histórico...'}
                      {loadingStep === 1 && 'A montar o treino...'}
                      {loadingStep === 2 && 'Quase pronto...'}
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] sm:pb-3 bg-app border-t border-white/[0.06]">
              {pendingConsentText !== null && (
                <div role="dialog" aria-label="Autorizar AB Coach" className="mb-2.5 p-3.5 rounded-2xl bg-surface border border-white/[0.08] space-y-2.5 text-xs">
                  <p className="text-zinc-200 leading-relaxed">
                    O AB Coach responde com a ajuda de um serviço de IA de terceiros: <strong className="text-white">{AI_CONSENT_PROVIDER}</strong>.
                    Para isso enviamos a tua mensagem e um resumo do teu treino (objetivos, cargas, treinos recentes, lesões e dores que indicaste, fadiga, check-ins e a prontidão dos dispositivos que ligaste, como sono e frequência cardíaca).
                    Não enviamos o teu nome nem o teu e-mail. Podes retirar esta autorização em Menu &gt; Conta e segurança.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const text = pendingConsentText;
                        setAiConsent(true);
                        setAiConsentState(true);
                        setPendingConsentText(null);
                        handleSend(text, messages, { consented: true });
                      }}
                      className="flex-1 min-h-[44px] rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-[12px] cursor-pointer"
                    >
                      Autorizar e enviar
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingConsentText(null)}
                      className="min-h-[44px] px-4 rounded-full text-zinc-400 hover:text-white text-[12px] cursor-pointer"
                    >
                      Agora não
                    </button>
                  </div>
                </div>
              )}
              {(!user || isGuest) && (
                <div className="mb-2.5 p-2.5 px-3.5 rounded-2xl bg-surface border border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-300">
                    Inicia sessão para consultares o AB Coach com IA.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenAuth) onOpenAuth();
                      onClose();
                    }}
                    className="min-h-[44px] px-4 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-xs shrink-0 transition-colors cursor-pointer"
                  >
                    Entrar
                  </button>
                </div>
              )}
              {usage && Number(usage.chat_limit) > 0 && (
                <p className="mb-2 text-[11px] text-zinc-400 text-center tabular-nums">
                  {Math.max(0, usage.chat_limit - usage.chat_used) > 0
                    ? `Restam ${Math.max(0, usage.chat_limit - usage.chat_used)} de ${usage.chat_limit} conversas esta semana no plano gratuito.`
                    : 'Usaste as conversas desta semana. Voltam na segunda-feira, ou fala todos os dias com o PRO.'}
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Pede um treino específico (ex.: peitoral inferior, 35 min, dor no ombro)..."
                  disabled={isLoading}
                  className="flex-1 bg-surface border border-white/[0.08] focus:border-accent-hover rounded-full px-4 py-2.5 text-base sm:text-sm text-zinc-100 placeholder-zinc-400 outline-none transition-colors min-h-[44px]"
                />

                <button
                  type="submit"
                  disabled={!inputText.trim() || isLoading}
                  aria-label="Enviar mensagem"
                  className={`p-2.5 rounded-full font-semibold flex items-center justify-center transition-colors border min-h-[44px] min-w-[44px] ${
                    inputText.trim() && !isLoading
                      ? 'bg-accent border-accent-hover text-white hover:bg-accent-hover active:scale-95 cursor-pointer'
                      : 'bg-white/[0.04] text-zinc-500 cursor-not-allowed border-white/[0.06]'
                  }`}
                >
                  <Send className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                </button>
              </form>
            </div>
          </ModalPanel>
        </ModalBackdrop>
      )}
      {isOpen && showUpgrade && (
        <Suspense key="pro-upgrade" fallback={null}>
          <ProUpgradeSheet reason={showUpgrade} onClose={() => setShowUpgrade(false)} />
        </Suspense>
      )}
    </AnimatePresence>
  );
}
