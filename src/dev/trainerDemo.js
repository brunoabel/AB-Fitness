/**
 * Dados fictícios do Trainer Hub, só em `vite dev`: abrir http://localhost:5173/?demo=<cenário>.
 * Cenários do PT: hub-0, hub-1, hub-3, hub-15, hub-erro, hub-limite. Do atleta: atleta-sem-pt, atleta-pt, atleta-treino,
 * atleta-sem-dia, atleta-resposta, atleta-mensagem, atleta-pendentes, atleta-erro.
 * Todos os pedidos ao Supabase e a /api ficam aqui e o localStorage passa a ser só em memória: nada sai para a base de
 * dados real e a sessão verdadeira do browser não é tocada. O main.jsx só importa este ficheiro com import.meta.env.DEV.
 */
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TRAINER = { id: uid(1), full_name: 'Marta Reis' };
const ATHLETE = { id: uid(2), full_name: 'Rui Costa' };
const DAY = 86400000;
const now = Date.now();
const ago = (days, hours = 2) => new Date(now - days * DAY - hours * 3600000).toISOString();
const dateIn = (days) => new Date(now + days * DAY).toISOString().slice(0, 10);

const EXERCISES = [
  ['supino-reto', 'Supino Reto com Barra', 'Peito', 60],
  ['puxada-frontal-aberta', 'Puxada Frontal Aberta', 'Costas', 45],
  ['remada-curvada', 'Remada Curvada com Barra', 'Costas', 40],
  ['rosca-direta', 'Rosca Direta com Barra W', 'Bíceps', 20]
].map(([exerciseCode, name, targetMuscle, targetWeight]) => ({ exerciseCode, name, targetMuscle, targetWeight, sets: 4, repsRange: '8-10', restSeconds: 90 }));

const program = (patch) => ({
  id: uid(900), trainer_id: TRAINER.id, athlete_id: ATHLETE.id, title: 'Tronco, semana 3', status: 'active', assigned_at: ago(10), target_rpe: 8,
  rest_timer_seconds: 90, coach_notes: 'Desce a barra em 3 segundos.', scheduled_days: [], expires_at: ago(-18), block_name: null, structure_json: EXERCISES, ...patch
});

// [nome, dias desde o último treino, treinos em 7 dias, dias desta semana, alterações]
const PEOPLE = [
  [ATHLETE.full_name, 19, 0, [], { last_pain_flag: true, tags: ['ombro'], private_notes: 'Evitar press atrás da nuca.' }],
  ['Ana Sofia Vasconcelos de Albuquerque', 0, 4, [1, 2, 3, 4], { monthly_fee_cents: 12000, billing_due_day: 2, next_due_date: dateIn(-8), tags: ['VIP'] }],
  ['João Pires', 0, 3, [1, 3, 4], {}],
  ['Beatriz Lima', 1, 7, [1, 2, 3], {}],
  ['Tiago Moura', 6, 1, [], { tags: ['iniciante'] }],
  ['Carla Nunes', null, 0, [], { tags: ['iniciante'] }],
  ['Diogo Faria', 0, 5, [1, 2, 3, 4], { monthly_fee_cents: 9000, billing_due_day: 12, next_due_date: dateIn(2) }],
  ['Inês Rocha', 1, 3, [1, 3], { monthly_fee_cents: 9000, billing_due_day: 28, next_due_date: dateIn(18) }],
  ['Miguel Sá', 2, 2, [2], {}],
  ['Rita Campos', 0, 4, [1, 2, 4], { last_actual_rpe: 10 }],
  ['Pedro Antunes', 1, 3, [2, 3], { nearest_program_expires_at: ago(2) }],
  ['Sara Melo', 3, 2, [1], { nearest_program_expires_at: ago(-2) }],
  ['Vasco Teles', 12, 0, [], {}],
  ['Laura Pinto', 0, 3, [1, 2, 4], {}],
  ['Hugo Dias', 1, 4, [1, 2, 3], {}]
].map(([full_name, last, workouts, week, patch], i) => ({
  roster_id: uid(100 + i), athlete_id: uid(2 + i), full_name, avatar_url: null, workouts_7d: workouts, active_days_7d: workouts, volume_7d_kg: workouts * 4100,
  streak: workouts, last_session_at: last == null ? null : ago(last), last_actual_rpe: 8, last_pain_flag: false, days_trained_this_week: week, tags: [],
  private_notes: null, plan_name: patch.monthly_fee_cents ? 'Acompanhamento mensal' : null, monthly_fee_cents: null, currency: 'EUR', billing_due_day: null,
  billing_status: 'paid', last_paid_at: null, next_due_date: null, habit_targets: { water_ml: 2500, steps_daily: 8000 }, days_per_week: 4, nearest_program_expires_at: null, ...patch
}));

const SESSIONS = [
  { id: uid(800), workout_title: 'Tronco, semana 3', completed_at: ago(19), duration_seconds: 3300, actual_rpe: 9, pain_flag: true, athlete_feedback: 'Senti uma picada no ombro direito na terceira série do supino.', coach_reply: null },
  { id: uid(801), workout_title: 'Pernas', completed_at: ago(22), duration_seconds: 3600, actual_rpe: 8, pain_flag: false, athlete_feedback: 'Correu bem.', coach_reply: 'Boa. Subimos 2,5 kg na próxima.', coach_replied_at: ago(21) },
  { id: uid(802), workout_title: 'Tronco, semana 2', completed_at: ago(26), duration_seconds: 3400, actual_rpe: 7, pain_flag: false, athlete_feedback: null, coach_reply: null }
].map((s) => ({ user_id: ATHLETE.id, assigned_program_id: uid(900), coach_replied_at: null, ...s }));

const LOGS = SESSIONS.flatMap((s, i) =>
  EXERCISES.flatMap((ex) =>
    [1, 2, 3].map((set) => ({
      id: `${s.id}-${ex.exerciseCode}-${set}`, user_id: ATHLETE.id, session_id: s.id, exercise_code: ex.exerciseCode, set_number: set, weight_kg: ex.targetWeight - i * 2.5,
      reps_completed: 9, completed: true, set_type: 'normal', rpe: 8, duration_seconds: null, created_at: s.completed_at
    }))
  )
);

function scenarioData(name) {
  const isTrainer = name.startsWith('hub-');
  const rosterSize = { 'hub-0': 0, 'hub-1': 1, 'hub-3': 3, 'hub-limite': 3 }[name] ?? PEOPLE.length;
  const linked = !isTrainer && name !== 'atleta-sem-pt';
  const today = new Date().getDay();
  const pending = name === 'atleta-pendentes';
  const me = isTrainer ? TRAINER : ATHLETE;
  const profile = (p, extra = {}) => ({ id: p.id, full_name: p.full_name, avatar_url: null, role: 'user', is_pro: false, is_verified: false, trial_ends_at: null, created_at: ago(200), ...extra });
  const roster = PEOPLE.slice(0, rosterSize);
  return {
    me,
    fails: name === 'hub-erro' ? /rpc\/get_roster_overview/ : name === 'atleta-erro' ? /assigned_programs|get_my_trainer_charges|trainer_messages|get_my_anamnesis|get_my_habit/ : null,
    rpc: {
      get_my_trainer: linked ? [{ trainer_id: TRAINER.id, full_name: TRAINER.full_name, avatar_url: null }] : [],
      get_roster_overview: roster,
      get_roster_member: (body) => roster.filter((r) => r.athlete_id === body.p_athlete_id),
      get_my_trainer_plan: [{ free_tier: name === 'hub-limite', athlete_limit: name === 'hub-limite' ? 3 : null, active_count: roster.length }],
      get_athlete_recovery_for_trainer: { biometrics: { provider: 'whoop', recovery_score: 41, hrv_ms: 48, sleep_hours: 6.2 }, fatigue: [{ muscle_id: 'peito', fatigue: 76, recovery: 24 }, { muscle_id: 'ombros', fatigue: 45, recovery: 55 }] },
      get_my_anamnesis_request: pending ? [{ id: uid(700), extra_questions: [] }] : [],
      get_my_habit_targets: linked ? [{ habit_targets: { water_ml: 2500, steps_daily: 8000, sleep_hours: 7.5 } }] : [],
      get_my_trainer_charges: pending
        ? [{ id: uid(701), trainer_id: TRAINER.id, trainer_name: TRAINER.full_name, amount_cents: 15000, reference_month: dateIn(-9), due_date: dateIn(-3), txid: 'DEMO1', status: 'pending', reported_at: null, pix_key: 'demo@example.invalid', receiver_name: 'MARTA REIS', receiver_city: 'RECIFE' }]
        : []
    },
    tables: {
      profiles: [
        profile(TRAINER, { role: 'coach', is_pro: true, trainer_invite_code: 'DEMO42' }),
        ...PEOPLE.map((p) => profile({ id: p.athlete_id, full_name: p.full_name }))
      ],
      user_fitness_profiles: [TRAINER.id, ATHLETE.id].map((user_id) => ({ user_id, onboarding_completed_at: ago(200), injuries: ['Ombro direito'], priority_muscles: ['peito'], experience_level: name === 'atleta-sem-dia' ? 'beginner' : 'intermediate', primary_goal: 'hypertrophy', weight_kg: 78, height_cm: 178, age: 31, training_location: 'gym', days_per_week: 4, session_minutes: 60, equipment: ['barbell', 'dumbbell'] })),
      assigned_programs: isTrainer
        ? [program({}), program({ id: uid(901), title: 'Tronco, semana 2', status: 'archived', assigned_at: ago(24) })]
        : linked
          ? [program({ scheduled_days: name === 'atleta-sem-dia' ? [] : name === 'atleta-treino' ? [today] : [(today + 2) % 7] })]
          : [],
      workout_sessions: isTrainer ? SESSIONS : name === 'atleta-resposta' ? [{ ...SESSIONS[1], user_id: ATHLETE.id, coach_replied_at: ago(1) }] : [],
      exercise_logs: isTrainer ? LOGS : [],
      athlete_readiness_checkins: isTrainer ? [0, 1, 2, 4].map((d) => ({ user_id: ATHLETE.id, checkin_date: dateIn(-d), score: 58 + d * 7, status: 'moderate', sleep: 3, energy: 3, soreness: 2 })) : [],
      trainer_messages: name === 'atleta-mensagem' || pending || isTrainer ? chatThread(isTrainer) : []
    }
  };
}

/** Conversa PT-atleta com vários dias, um vídeo e, no fim, uma mensagem por ler para quem abre. */
function chatThread(isTrainer) {
  const msg = (n, from, body, created_at, extra = {}) => ({ id: uid(600 + n), trainer_id: TRAINER.id, athlete_id: ATHLETE.id, sender_id: from.id, body, video_url: null, read_at: created_at, created_at, ...extra });
  return [
    msg(1, TRAINER, 'Bom treino ontem! No agachamento desce mais devagar, 3 segundos na descida.', ago(3, 5)),
    msg(2, TRAINER, 'Vê este vídeo antes do próximo treino.', ago(3, 4.95), { video_url: 'https://www.youtube.com/watch?v=ultWZbUMPL8' }),
    msg(3, ATHLETE, 'Vi o vídeo, obrigado. Senti o ombro direito no supino na última série.', ago(2, 3)),
    msg(4, TRAINER, 'Baixa a carga do supino para 60 kg esta semana e diz-me como reage.', ago(2, 2.9)),
    msg(5, ATHLETE, 'Combinado.', ago(2, 2.8)),
    isTrainer
      ? msg(6, ATHLETE, 'O ombro está melhor, mas ainda sinto no fim da série.', ago(0, 1), { read_at: null })
      : msg(6, TRAINER, 'Como está o ombro hoje?', ago(0, 1), { read_at: null })
  ];
}

/** Filtros do PostgREST que a app usa: eq, neq, is, in, gte, not.is.null, order e limit. */
function query(rows, params) {
  let out = [...rows];
  for (const [key, raw] of params) {
    if (['select', 'limit', 'offset', 'on_conflict', 'columns', 'or'].includes(key)) continue;
    if (key === 'order') {
      const [col, dir] = raw.split(',')[0].split('.');
      out.sort((a, b) => String(a[col]).localeCompare(String(b[col])) * (dir === 'desc' ? -1 : 1));
      continue;
    }
    const [op, ...rest] = raw.split('.');
    const val = rest.join('.');
    if (op === 'eq') out = out.filter((r) => String(r[key]) === val);
    else if (op === 'neq') out = out.filter((r) => String(r[key]) !== val);
    else if (op === 'gte') out = out.filter((r) => String(r[key]) >= val);
    else if (op === 'is') out = out.filter((r) => (val === 'null' ? r[key] == null : String(r[key]) === val));
    else if (raw === 'not.is.null') out = out.filter((r) => r[key] != null);
    else if (op === 'in') out = out.filter((r) => val.slice(1, -1).split(',').includes(String(r[key])));
  }
  return params.has('limit') ? out.slice(0, Number(params.get('limit'))) : out;
}

const json = (status, body, headers = {}) =>
  new Response(body == null && status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

function memoryStorage() {
  const proto = {
    getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
    setItem(k, v) { this[k] = String(v); },
    removeItem(k) { delete this[k]; },
    clear() { for (const k of Object.keys(this)) delete this[k]; },
    key(i) { return Object.keys(this)[i] ?? null; },
    get length() { return Object.keys(this).length; }
  };
  return Object.create(proto);
}

export function installTrainerDemo(name) {
  const data = scenarioData(name);
  const user = { id: data.me.id, aud: 'authenticated', role: 'authenticated', email: 'demo@example.invalid', app_metadata: {}, user_metadata: { full_name: data.me.full_name }, created_at: ago(200) };
  const exp = Math.floor(now / 1000) + 365 * 86400;
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp, role: 'authenticated' })}.demo`, token_type: 'bearer', expires_in: 365 * 86400, expires_at: exp, refresh_token: 'demo', user };

  const storage = memoryStorage();
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  const host = new URL(import.meta.env.VITE_SUPABASE_URL || 'https://tegdtjmglvrvgerrtivx.supabase.co').hostname;
  storage.setItem(`sb-${host.split('.')[0]}-auth-token`, JSON.stringify(session));
  storage.setItem('ab_fitness_marketing_capture_v1', 'true');
  storage.setItem('ab_fitness_user_profile_v1', JSON.stringify({ name: data.me.full_name, goal: 'hipertrofia', level: 'intermediario', daysPerWeek: 4 }));

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const req = input instanceof Request ? input : null;
    const url = new URL(req ? req.url : String(input), window.location.href);
    const isApi = url.origin === window.location.origin && url.pathname.startsWith('/api/');
    if (!url.hostname.endsWith('.supabase.co') && !isApi) return realFetch(input, init);
    const method = (init.method || req?.method || 'GET').toUpperCase();
    const accept = new Headers(init.headers || req?.headers).get('accept') || '';
    await new Promise((resolve) => setTimeout(resolve, 250));
    if (data.fails?.test(url.pathname)) return json(503, { code: '503', message: 'Falha de rede simulada' });
    if (url.pathname.startsWith('/auth/v1/')) return url.pathname.endsWith('/user') ? json(200, user) : url.pathname.endsWith('/token') ? json(200, session) : json(204);
    const [, rpc] = url.pathname.match(/^\/rest\/v1\/rpc\/([^/]+)/) || [];
    if (rpc) {
      const answer = data.rpc[rpc];
      return json(200, typeof answer === 'function' ? answer(JSON.parse(init.body || '{}')) : answer ?? null);
    }
    const [, table] = url.pathname.match(/^\/rest\/v1\/([^/]+)/) || [];
    if (!table) return json(200, null);
    // A conversa guarda o que se envia e as leituras, para a demo se comportar como a app real
    if (table === 'trainer_messages' && method === 'POST') {
      const row = { id: uid(700 + data.tables.trainer_messages.length), read_at: null, video_url: null, created_at: new Date().toISOString(), ...JSON.parse(init.body || '{}') };
      data.tables.trainer_messages.push(row);
      return accept.includes('pgrst.object') ? json(201, row) : json(201, [row]);
    }
    if (table === 'trainer_messages' && method === 'PATCH') {
      const patch = JSON.parse(init.body || '{}');
      for (const r of query(data.tables.trainer_messages, url.searchParams)) Object.assign(r, patch);
      return json(204);
    }
    const rows = query(data.tables[table] || [], url.searchParams);
    if (accept.includes('pgrst.object')) return rows.length === 1 ? json(200, rows[0]) : json(406, { code: 'PGRST116', details: 'The result contains 0 rows', message: '' });
    if (method === 'HEAD') return new Response(null, { status: 200, headers: { 'content-range': `*/${rows.length}` } });
    return json(method === 'POST' ? 201 : 200, rows, { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` });
  };

  // O Realtime também fica local: o socket nunca chega a abrir
  const RealSocket = window.WebSocket;
  window.WebSocket = function DemoSocket(url, protocols) {
    if (!String(url).includes('.supabase.co')) return new RealSocket(url, protocols);
    return Object.assign(new EventTarget(), { readyState: 0, send() {}, close() {} });
  };
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
}
