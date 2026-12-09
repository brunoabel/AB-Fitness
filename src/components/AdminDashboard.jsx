import React, { useState, useEffect, Suspense, lazy } from 'react';
import { SkeletonList } from './ui/Skeleton';
import { 
  Users, 
  Dumbbell, 
  Trophy, 
  Clock, 
  Search, 
  RefreshCw, 
  X, 
  Activity,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ShieldPlus,
  ShieldMinus,
  Crown,
  Download,
  Sparkles
} from 'lucide-react';
import { fetchAdminAthletesData, fetchAthleteDetails, promoteToCoach, demoteToAthlete } from '../services/workoutService';
import { triggerHaptic } from '../utils/audio';
import { useAuth } from '../context';
import ABLogo from './ABLogo';
import { getLocalWaitlist, fetchWaitlistLeads, exportWaitlistCsv } from '../services/waitlistService';
import { PRIVATE_LAUNCH_MODE } from '../config/launchMode';
import { localDateKey } from '../utils/dateKey';
import AdminCredentialsPanel from './AdminCredentialsPanel';

const EngineMetricsPanel = lazy(() => import('./admin/EngineMetricsPanel'));
const ModerationPanel = lazy(() => import('./admin/ModerationPanel'));
const AdminVipPassesPanel = lazy(() => import('./admin/AdminVipPassesPanel'));
const ClientErrorsPanel = lazy(() => import('./admin/ClientErrorsPanel'));

export default function AdminDashboard({ onBackToWorkout }) {
  const { isCeo } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [athletes, setAthletes] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [stats, setStats] = useState({ totalLogs: 0, totalVolume: 0, totals: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('athletes'); // 'athletes' | 'sessions' | 'waitlist' | 'engine' | 'moderation' | 'errors'
  const [waitlistLeads, setWaitlistLeads] = useState(() => getLocalWaitlist());
  const [selectedAthlete, setSelectedAthlete] = useState(null);
  const [athleteDetailsLoading, setAthleteDetailsLoading] = useState(false);
  const [athleteDetails, setAthleteDetails] = useState(null);
  const [roleActionLoading, setRoleActionLoading] = useState(false);
  const [roleActionError, setRoleActionError] = useState('');
  const [loadError, setLoadError] = useState('');

  const loadData = async () => {
    setLoadError('');
    try {
      const data = await fetchAdminAthletesData();
      const leads = await fetchWaitlistLeads();
      setAthletes(data.athletes || []);
      setSessions(data.sessions || []);
      setStats({
        totalLogs: data.totalLogsCount || 0,
        totalVolume: data.totalVolumeKg || 0,
        totals: data.totals || null
      });
      if (Array.isArray(leads)) setWaitlistLeads(leads);
    } catch (err) {
      console.error('Erro ao carregar dados admin:', err);
      setLoadError('Não foi possível sincronizar os dados do painel. Verifica a ligação e tenta novamente.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const data = await fetchAdminAthletesData();
        const leads = await fetchWaitlistLeads();
        if (isMounted) {
          setAthletes(data.athletes || []);
          setSessions(data.sessions || []);
          setStats({
            totalLogs: data.totalLogsCount || 0,
            totalVolume: data.totalVolumeKg || 0,
            totals: data.totals || null
          });
          if (Array.isArray(leads)) setWaitlistLeads(leads);
        }
      } catch (err) {
        if (isMounted) console.error('Erro ao carregar dados admin:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (activeTab === 'waitlist') {
      fetchWaitlistLeads().then((leads) => {
        if (Array.isArray(leads)) setWaitlistLeads(leads);
      });
    }
  }, [activeTab]);

  const handleRefresh = () => {
    setRefreshing(true);
    triggerHaptic(10);
    loadData();
  };

  const handleViewAthlete = async (ath) => {
    triggerHaptic(15);
    setSelectedAthlete(ath);
    setAthleteDetailsLoading(true);
    const details = await fetchAthleteDetails(ath.id);
    setAthleteDetails(details);
    setAthleteDetailsLoading(false);
    setRoleActionError('');
  };

  const handleToggleCoachRole = async () => {
    if (!selectedAthlete) return;
    triggerHaptic(15);
    setRoleActionLoading(true);
    setRoleActionError('');
    const isCoach = selectedAthlete.role === 'coach';
    const { data, error } = isCoach
      ? await demoteToAthlete(selectedAthlete.id)
      : await promoteToCoach(selectedAthlete.id);
    setRoleActionLoading(false);
    if (error) {
      setRoleActionError(error);
      return;
    }
    setSelectedAthlete((prev) => ({ ...prev, role: data.role }));
    setAthletes((prev) => prev.map((a) => (a.id === data.id ? { ...a, role: data.role } : a)));
  };

  // Filtragem de atletas por nome ou e-mail
  const filteredAthletes = athletes.filter((ath) => {
    const q = searchQuery.toLowerCase();
    const nameMatch = (ath.full_name || '').toLowerCase().includes(q);
    const emailMatch = (ath.email || '').toLowerCase().includes(q);
    return nameMatch || emailMatch;
  });

  const formatDate = (isoString) => {
    if (!isoString) return 'Recentemente';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('pt-PT', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  const formatTimeAgo = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('pt-PT', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const handleExportWaitlist = () => {
    const csv = exportWaitlistCsv(waitlistLeads);
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ab_fitness_waitlist_${localDateKey()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerHaptic([10, 30, 10]);
  };

  return (
    <div className="min-h-dvh bg-black text-zinc-100 flex flex-col justify-between transition-colors animate-fadeIn">
      <div className="w-full max-w-5xl mx-auto min-h-dvh bg-app relative flex flex-col justify-between border-x border-white/[0.08]">
        
        {/* Top Header do Painel de Admin */}
        <header className="sticky top-0 z-20 w-full bg-app/95 backdrop-blur-md border-b border-white/[0.08] transition-colors pt-[max(env(safe-area-inset-top,0px),12px)]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-2.5 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={onBackToWorkout}
                className="w-11 h-11 rounded-full bg-surface hover:bg-surface-2 text-zinc-300 hover:text-white transition-colors cursor-pointer active:scale-95 flex items-center justify-center border border-white/[0.08]"
                title="Voltar aos Treinos"
                aria-label="Voltar aos Treinos"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2.5">
                <ABLogo size={36} showText={false} />
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h1 className="text-xs sm:text-sm font-bold tracking-tight text-white uppercase leading-none">
                      {isCeo ? 'Painel Executivo CEO' : 'Painel do Treinador'}
                    </h1>
                    {isCeo ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/60 text-white border border-accent-hover text-[10px] font-bold uppercase tracking-wider leading-none">
                        <Crown className="w-3 h-3 text-white" />
                        CEO & FUNDADOR
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-primary text-app text-[11px] font-bold uppercase tracking-wider leading-none">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 font-medium mt-0.5">
                    {isCeo ? 'Controlo Supremo de Atletas, Métricas & Ecossistema' : 'Gestão Geral de Atletas & Treinos'}
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className={`w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer active:scale-95 flex items-center justify-center border border-zinc-700 ${
                refreshing ? 'opacity-50' : ''
              }`}
              title="Atualizar dados"
              aria-label="Atualizar dados de atletas"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Conteúdo Principal do Painel */}
        <main className="p-4 sm:p-6 space-y-5 flex-1 pb-16">
          
          {loadError && (
            <div className="py-2.5 px-3 border-l-2 border-rose-500 bg-rose-500/[0.06] text-xs font-semibold text-rose-300">
              {loadError}
            </div>
          )}

          {/* Ledger Editorial de Métricas Globais */}
          <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-y border-white/[0.06] py-3.5">
            <div className="pr-3 sm:pr-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 mb-1">
                <Users className="w-3.5 h-3.5 text-zinc-400" />
                <span>Atletas</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-display tabular-nums text-white">
                {stats.totals?.athletes ?? athletes.length}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {stats.totals ? `${stats.totals.activeAthletes7d} ativos em 7 dias` : 'registados'}
              </div>
            </div>

            <div className="px-3 sm:px-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 mb-1">
                <Dumbbell className="w-3.5 h-3.5 text-zinc-400" />
                <span>Treinos</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-display tabular-nums text-white">
                {stats.totals?.sessions ?? sessions.length}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {stats.totals ? `${stats.totals.sessions7d} em 7 dias` : 'concluídos'}
              </div>
            </div>

            <div className="pl-3 sm:pl-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 mb-1">
                <Trophy className="w-3.5 h-3.5 text-zinc-400" />
                <span>Volume</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-display tabular-nums text-white">
                {stats.totalVolume > 999 ? `${(stats.totalVolume / 1000).toFixed(1)}t` : `${stats.totalVolume} kg`}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">levantados</div>
            </div>
          </div>

          {/* Banner de Status: Modo Lançamento Privado / Fechado para Marketing */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-surface-2/80 border border-accent-hover/60 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent-hover"></span>
              </span>
              <div className="min-w-0">
                <p className="font-bold text-white truncate">
                  {PRIVATE_LAUNCH_MODE ? 'App Fechada para Marketing (Lançamento VIP Ativo)' : 'App Aberta ao Público'}
                </p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {PRIVATE_LAUNCH_MODE ? 'Apenas o Administrador/CEO tem acesso ao interior da app. Visitantes vêem a Waitlist.' : 'Qualquer atleta pode criar conta e aceder à app.'}
                </p>
              </div>
            </div>
            <div className="flex-shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-accent/60 border border-accent-hover text-white text-[10px] uppercase font-bold tracking-wider">
                {PRIVATE_LAUNCH_MODE ? 'Privado' : 'Aberto'}
              </span>
            </div>
          </div>

          {/* Abas: Atletas / Treinos / Waitlist / Convites / Selos / Motor / Moderação */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-zinc-900 rounded-xl border border-white/10 text-xs font-bold tabular-nums">
            <button
              onClick={() => {
                setActiveTab('athletes');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'athletes'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Atletas ({stats.totals?.athletes ?? athletes.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('sessions');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'sessions'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Treinos ({stats.totals?.sessions ?? sessions.length})
            </button>
            <button
              onClick={() => {
                setActiveTab('waitlist');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'waitlist'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Waitlist ({waitlistLeads.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('vip-passes');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'vip-passes'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Convites
            </button>
            <button
              onClick={() => {
                setActiveTab('credentials');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'credentials'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Selos
            </button>
            <button
              onClick={() => {
                setActiveTab('engine');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'engine'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Motor
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('moderation');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'moderation'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Moderação
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('errors');
                triggerHaptic(10);
              }}
              className={`shrink-0 px-3 min-h-[40px] py-2 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'errors'
                  ? 'bg-zinc-800 text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Erros
            </button>
          </div>

          {activeTab === 'vip-passes' && (
            <Suspense fallback={<SkeletonList />}>
              <AdminVipPassesPanel />
            </Suspense>
          )}
          {activeTab === 'credentials' && <AdminCredentialsPanel />}
          {activeTab === 'moderation' && (
            <Suspense fallback={<SkeletonList />}>
              <ModerationPanel />
            </Suspense>
          )}

          {activeTab === 'errors' && (
            <Suspense fallback={<SkeletonList />}>
              <ClientErrorsPanel />
            </Suspense>
          )}

          {activeTab === 'engine' && (
            <Suspense fallback={<SkeletonList />}>
              <EngineMetricsPanel />
            </Suspense>
          )}

          {/* Campo de Pesquisa */}
          {activeTab === 'athletes' && (
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Pesquisar por nome ou e-mail..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-900 border border-white/10 text-base sm:text-xs font-medium text-white placeholder-zinc-400 focus:outline-none focus:border-zinc-400 transition-colors"
              />
            </div>
          )}

          {/* TAB 1: LISTA DE ATLETAS */}
          {activeTab === 'athletes' && (
            <div className="space-y-2">
              {loading ? (
                <SkeletonList rows={4} label="A carregar lista de atletas" />
              ) : filteredAthletes.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-white/10 text-center text-xs text-zinc-400">
                  Nenhum atleta encontrado para esta pesquisa.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {filteredAthletes.map((ath) => {
                    const athSessionsCount = ath.session_count ?? sessions.filter((s) => s.user_id === ath.id).length;
                    const isAthCeo = ath.role === 'ceo';
                    const isCurrentAdmin = isAthCeo || ath.role === 'admin';
                    const initials = (ath.full_name || ath.email || 'A')
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2);

                    return (
                      <div
                        key={ath.id}
                        onClick={() => handleViewAthlete(ath)}
                        className="p-3.5 rounded-xl bg-zinc-900 border border-white/10 hover:border-zinc-700 transition-colors cursor-pointer flex items-center justify-between active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3">
                          {/* Avatar com Iniciais */}
                          <div className="w-10 h-10 rounded-xl bg-white text-zinc-950 flex items-center justify-center font-bold text-xs shrink-0">
                            {initials}
                          </div>

                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-xs font-bold text-white leading-tight">
                                {ath.full_name || ath.email.split('@')[0]}
                              </h4>
                              {isAthCeo ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/60 text-white border border-accent-hover text-[10px] font-bold uppercase tracking-wider">
                                  <Crown className="w-2.5 h-2.5 text-white" />
                                  CEO
                                </span>
                              ) : isCurrentAdmin ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                                  Treinador
                                </span>
                              ) : ath.role === 'coach' ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-accent border border-accent-hover text-[11px] font-bold uppercase tracking-wider text-white">
                                  Personal Trainer
                                </span>
                              ) : null}
                            </div>
                            <p className="text-[11px] text-zinc-400 font-medium truncate max-w-[180px]">
                              {ath.email}
                            </p>
                            <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400 tabular-nums">
                              <span>Desde: {formatDate(ath.created_at)}</span>
                              <span>·</span>
                              <span className="font-semibold text-zinc-300">
                                {athSessionsCount} {athSessionsCount === 1 ? 'treino concluído' : 'treinos concluídos'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SESSÕES RECENTES CONCLUÍDAS */}
          {activeTab === 'sessions' && (
            <div className="space-y-2">
              {stats.totals && stats.totals.sessions > sessions.length && (
                <p className="text-[11px] text-zinc-500">A mostrar os {sessions.length} treinos mais recentes de {stats.totals.sessions}.</p>
              )}
              {sessions.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-white/10 text-center space-y-2">
                  <Activity className="w-6 h-6 text-zinc-400 mx-auto" />
                  <h4 className="text-xs font-bold text-zinc-300">
                    Nenhum treino registado ainda
                  </h4>
                  <p className="text-[11px] text-zinc-500 max-w-xs mx-auto">
                    Assim que qualquer atleta concluir um treino na aplicação, ele surgirá aqui com métricas em tempo real.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {sessions.map((sess) => {
                    const athleteOwner = sess.athlete_name ? null : athletes.find((a) => a.id === sess.user_id);
                    const athleteName = sess.athlete_name || athleteOwner?.full_name || athleteOwner?.email?.split('@')[0] || 'Atleta';
                    const durationMin = Math.round((sess.duration_seconds || 0) / 60);

                    return (
                      <div
                        key={sess.id}
                        className="p-3.5 rounded-xl bg-zinc-900 border border-white/10 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[11px] font-bold text-zinc-200">
                            {sess.workout_day_name}
                          </span>
                          <span className="text-[11px] text-zinc-500 tabular-nums font-medium">
                            {formatTimeAgo(sess.completed_at)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-white">
                            {sess.workout_title}
                          </h4>
                          <div className="flex items-center gap-1 text-[11px] text-zinc-500 font-semibold tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-zinc-400" />
                            <span>{durationMin} min</span>
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-400">
                          <span>Atleta: <strong className="text-zinc-200">{athleteName}</strong></span>
                          <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Concluído
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: LEADS DE MARKETING / LISTA VIP (WAITLIST) */}
          {activeTab === 'waitlist' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-zinc-900 border border-white/10">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-zinc-300" />
                    Leads Capturados no Lançamento Privado
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                    Total de <strong>{waitlistLeads.length}</strong> atletas em lista de espera aguardando convite de membro fundador.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      triggerHaptic(10);
                      const leads = await fetchWaitlistLeads();
                      if (Array.isArray(leads)) setWaitlistLeads(leads);
                    }}
                    className="py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-white/10"
                    title="Atualizar lista da nuvem"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Atualizar</span>
                  </button>
                  {waitlistLeads.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportWaitlist}
                      className="py-2 px-3.5 rounded-xl bg-white text-zinc-950 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-zinc-200 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Exportar CSV</span>
                    </button>
                  )}
                </div>
              </div>

              {waitlistLeads.length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-white/10 text-center space-y-2.5">
                  <Sparkles className="w-7 h-7 text-zinc-500 mx-auto" />
                  <h4 className="text-xs font-bold text-zinc-300">
                    Ainda não foram registados leads na lista
                  </h4>
                  <p className="text-[11px] text-zinc-500 max-w-sm mx-auto">
                    Assim que os visitantes da campanha de marketing preencherem o formulário no ecrã de lançamento privado, surgirão aqui em tempo real.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {waitlistLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="p-3.5 rounded-xl bg-zinc-900 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-surface-2 border border-white/[0.08] text-white flex items-center justify-center font-bold text-xs tabular-nums">
                          {lead.queue_position ? `#${lead.queue_position}` : (lead.name || lead.email).slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">{lead.name || 'Atleta VIP'}</span>
                            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] text-zinc-400 uppercase font-medium">
                              {lead.goal || 'Geral'}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400">{lead.email}</p>
                          {(lead.utm_source || lead.referred_by || lead.referral_count > 0) && (
                            <p className="text-[10px] text-zinc-500">
                              {[
                                lead.utm_source && `origem: ${lead.utm_source}${lead.utm_campaign ? ` / ${lead.utm_campaign}` : ''}`,
                                lead.referred_by && `indicado por ${lead.referred_by}`,
                                lead.referral_count > 0 && `${lead.referral_count} indicações`
                              ].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-[11px] text-zinc-500 tabular-nums">
                        {lead.created_at ? new Date(lead.created_at).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'Recente'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </main>

        {/* Modal de Detalhes do Atleta Selecionado */}
        {selectedAthlete && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-fadeIn"
            onClick={() => {
              setSelectedAthlete(null);
              setAthleteDetails(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Detalhes de ${selectedAthlete.full_name || 'Atleta'}`}
              className="w-full sm:max-w-lg bg-app rounded-t-3xl sm:rounded-2xl overflow-hidden border border-white/[0.08] flex flex-col max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] sm:max-h-[85dvh] pb-[env(safe-area-inset-bottom,0px)] animate-slideUp"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header do Modal */}
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-zinc-900">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white text-zinc-950 flex items-center justify-center font-bold text-xs">
                    {(selectedAthlete.full_name || selectedAthlete.email).slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white leading-tight">
                      {selectedAthlete.full_name || 'Atleta'}
                    </h3>
                    <p className="text-[11px] text-zinc-500">{selectedAthlete.email}</p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedAthlete(null);
                    setAthleteDetails(null);
                  }}
                  className="w-10 h-10 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Fechar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Corpo com Histórico do Atleta */}
              <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
                {athleteDetailsLoading ? (
                  <SkeletonList rows={3} label="A carregar histórico do atleta" />
                ) : (
                  <>
                    <div className="py-3 border-y border-white/10 space-y-2">
                      <div className="flex justify-between text-zinc-400">
                        <span>Perfil Desportivo:</span>
                        <strong className="text-zinc-200 uppercase">
                          {selectedAthlete.athlete_type || 'Futebol & Musculação'}
                        </strong>
                      </div>
                      <div className="flex justify-between text-zinc-400 tabular-nums">
                        <span>Data de Início:</span>
                        <strong className="text-zinc-200">
                          {formatDate(selectedAthlete.created_at)}
                        </strong>
                      </div>
                      <div className="flex justify-between text-zinc-400 tabular-nums">
                        <span>Total de Sessões:</span>
                        <strong className="text-zinc-200 font-bold">
                          {athleteDetails?.sessions?.length || 0} treinos
                        </strong>
                      </div>
                    </div>

                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 px-1 pt-1">
                      Sessões Concluídas por este Atleta
                    </h4>

                    {athleteDetails?.sessions?.length === 0 ? (
                      <div className="py-6 border-y border-white/10 text-center text-zinc-400 text-xs">
                        Este atleta ainda não registou sessões na base de dados.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06] border-y border-white/10">
                        {(athleteDetails?.sessions || []).map((s) => (
                          <div
                            key={s.id}
                            className="py-2.5 flex items-center justify-between"
                          >
                            <div>
                              <div className="font-bold text-white">
                                {s.workout_title}
                              </div>
                              <div className="text-[11px] text-zinc-500 tabular-nums">
                                {s.workout_day_name} · {Math.round((s.duration_seconds || 0) / 60)} min
                              </div>
                            </div>
                            <span className="text-[11px] text-zinc-500 tabular-nums font-semibold">
                              {formatTimeAgo(s.completed_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Promover/remover papel de Trainer */}
              {selectedAthlete && selectedAthlete.role !== 'admin' && selectedAthlete.role !== 'ceo' && (
                <div className="px-4 pt-3.5 border-t border-white/10 bg-zinc-900 space-y-2">
                  {roleActionError && (
                    <p className="text-[11px] text-red-400">{roleActionError}</p>
                  )}
                  <button
                    onClick={handleToggleCoachRole}
                    disabled={roleActionLoading}
                    className={`w-full min-h-[44px] rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${
                      selectedAthlete.role === 'coach'
                        ? 'bg-zinc-800 text-zinc-300 border border-white/10 hover:bg-zinc-700'
                        : 'bg-white text-zinc-950 hover:bg-zinc-200'
                    }`}
                  >
                    {selectedAthlete.role === 'coach' ? (
                      <>
                        <ShieldMinus className="w-4 h-4" />
                        {roleActionLoading ? 'A remover...' : 'Remover papel de Trainer'}
                      </>
                    ) : (
                      <>
                        <ShieldPlus className="w-4 h-4" />
                        {roleActionLoading ? 'A promover...' : 'Promover a Trainer'}
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Botão Fechar */}
              <div className="p-3.5 border-t border-white/10 bg-zinc-900">
                <button
                  onClick={() => {
                    setSelectedAthlete(null);
                    setAthleteDetails(null);
                    setRoleActionError('');
                  }}
                  className="w-full min-h-[48px] py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-bold text-xs active:scale-[0.99] transition-colors cursor-pointer"
                >
                  Fechar Detalhes
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
