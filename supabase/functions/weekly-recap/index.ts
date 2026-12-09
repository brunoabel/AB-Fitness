// Edge Function weekly-recap: resumo semanal por e-mail (segunda-feira), só para quem ativou o opt-in.
//
// POST  (pg_cron, cabeçalho x-recap-secret)   -> envia o resumo da semana anterior a cada atleta com opt-in
//       body { dryRun: true, userId }          -> devolve o HTML sem enviar (testes)
// GET/POST ?unsubscribe=<uid>&t=<token>        -> cancela num toque (link no e-mail e List-Unsubscribe)
//
// Segredos: RESEND_API_KEY, WEEKLY_RECAP_SECRET (e opcional RECAP_FROM). Publicar com --no-verify-jwt.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const SECRET = Deno.env.get("WEEKLY_RECAP_SECRET") ?? "";
const FROM = Deno.env.get("RECAP_FROM") ?? "AB Fitness <no-reply@abfitness.app>";
const APP_URL = "https://www.abfitness.app";
const BATCH_LIMIT = 100;
const FETCH_TIMEOUT_MS = 8000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Payload = {
  week_start: string;
  week_end: string;
  sessions: number;
  minutes: number;
  volume_kg: number;
  runs_km: number;
  prs: number;
  acwr: number | null;
  streak: number;
  active_last_28d: number;
  next_workout: { title?: string; day_name?: string; day_number?: number } | null;
};

const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {})
    }
  });

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Idioma do e-mail: o da app, guardado pela app em user_metadata.locale (sem ele, PT-PT)
type Locale = "pt-PT" | "pt-BR" | "en";
function normalizeLocale(value: unknown): Locale {
  const tag = String(value ?? "").trim().toLowerCase().replace("_", "-");
  if (tag === "pt-br" || tag.startsWith("pt-br-")) return "pt-BR";
  if (tag.startsWith("en")) return "en";
  return "pt-PT";
}
const INTL: Record<Locale, string> = { "pt-PT": "pt-PT", "pt-BR": "pt-BR", en: "en-GB" };

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const COPY = {
  "pt-PT": {
    weekdays: ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"],
    stats: { sessions: "Treinos", volume: "Volume", minutes: "Minutos", km: "Km corridos", prs: "Recordes" },
    acwrHigh: (x: string) => `Carga ${x}× a média recente: semana pesada. Dá prioridade ao sono e não subas mais a carga.`,
    acwrLow: (x: string) => `Carga ${x}× a média recente: semana leve. Há margem para voltar ao ritmo.`,
    acwrOk: (x: string) => `Carga ${x}× a média recente: dentro da zona ideal.`,
    headline: (n: number, s: string) => `${s} ${plural(n, "treino", "treinos")} na semana passada`,
    headlineNone: "Semana sem treinos registados",
    subject: (name: string, n: number, s: string, prs: number) =>
      `${name ? `${name}, ` : ""}a tua semana: ${s} ${plural(n, "treino", "treinos")}${prs > 0 ? ` e ${prs} ${plural(prs, "recorde", "recordes")}` : ""}`,
    subjectNone: (name: string) => (name ? `${name}, esta semana é para voltar` : "Esta semana é para voltar"),
    range: (a: string, b: string) => `${a} a ${b}`,
    streak: "Sequência atual:",
    days: (n: number) => plural(n, "dia", "dias"),
    next: "Próximo treino:",
    cta: "Abrir a AB Fitness",
    why: "Recebes este e-mail porque ativaste o resumo semanal na AB Fitness.",
    unsubscribe: "Deixar de receber",
    unsubscribed: "Já não vais receber o resumo semanal. Podes voltar a ativá-lo no menu da app.",
    invalidLink: "Este link não é válido."
  },
  "pt-BR": {
    weekdays: ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"],
    stats: { sessions: "Treinos", volume: "Volume", minutes: "Minutos", km: "Km corridos", prs: "Recordes" },
    acwrHigh: (x: string) => `Carga ${x}× a média recente: semana pesada. Priorize o sono e não aumente mais a carga.`,
    acwrLow: (x: string) => `Carga ${x}× a média recente: semana leve. Tem margem para voltar ao ritmo.`,
    acwrOk: (x: string) => `Carga ${x}× a média recente: dentro da zona ideal.`,
    headline: (n: number, s: string) => `${s} ${plural(n, "treino", "treinos")} na semana passada`,
    headlineNone: "Semana sem treinos registrados",
    subject: (name: string, n: number, s: string, prs: number) =>
      `${name ? `${name}, ` : ""}sua semana: ${s} ${plural(n, "treino", "treinos")}${prs > 0 ? ` e ${prs} ${plural(prs, "recorde", "recordes")}` : ""}`,
    subjectNone: (name: string) => (name ? `${name}, esta semana é para voltar` : "Esta semana é para voltar"),
    range: (a: string, b: string) => `${a} a ${b}`,
    streak: "Sequência atual:",
    days: (n: number) => plural(n, "dia", "dias"),
    next: "Próximo treino:",
    cta: "Abrir o AB Fitness",
    why: "Você recebe este e-mail porque ativou o resumo semanal no AB Fitness.",
    unsubscribe: "Cancelar inscrição",
    unsubscribed: "Você não vai mais receber o resumo semanal. Pode ativá-lo de novo no menu do app.",
    invalidLink: "Este link não é válido."
  },
  en: {
    weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    stats: { sessions: "Workouts", volume: "Volume", minutes: "Minutes", km: "Km run", prs: "Records" },
    acwrHigh: (x: string) => `Load ${x}× your recent average: a heavy week. Prioritize sleep and don't push the load any higher.`,
    acwrLow: (x: string) => `Load ${x}× your recent average: a light week. There's room to get back on track.`,
    acwrOk: (x: string) => `Load ${x}× your recent average: right in the ideal zone.`,
    headline: (n: number, s: string) => `${s} ${plural(n, "workout", "workouts")} last week`,
    headlineNone: "No workouts logged last week",
    subject: (name: string, n: number, s: string, prs: number) =>
      `${name ? `${name}, ` : ""}your week: ${s} ${plural(n, "workout", "workouts")}${prs > 0 ? ` and ${prs} ${plural(prs, "record", "records")}` : ""}`,
    subjectNone: (name: string) => (name ? `${name}, this is the week to get back to it` : "This is the week to get back to it"),
    range: (a: string, b: string) => `${a} to ${b}`,
    streak: "Current streak:",
    days: (n: number) => plural(n, "day", "days"),
    next: "Next workout:",
    cta: "Open AB Fitness",
    why: "You're getting this email because you turned on the weekly recap in AB Fitness.",
    unsubscribe: "Unsubscribe",
    unsubscribed: "You won't get the weekly recap anymore. You can turn it back on in the app menu.",
    invalidLink: "This link isn't valid."
  }
} as const;

const fmtInt = (n: number, locale: Locale = "pt-PT") => Math.round(n).toLocaleString(INTL[locale]);
const fmtDec = (n: number, locale: Locale) => n.toLocaleString(INTL[locale], { maximumFractionDigits: 1 });
const fmtDay = (iso: string, locale: Locale = "pt-PT") =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(INTL[locale], { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");

function acwrLine(acwr: number | null, locale: Locale = "pt-PT") {
  if (acwr === null) return "";
  const c = COPY[locale];
  const x = acwr.toLocaleString(INTL[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (acwr > 1.5) return c.acwrHigh(x);
  if (acwr < 0.8) return c.acwrLow(x);
  return c.acwrOk(x);
}

function buildEmail(firstName: string, p: Payload, unsubscribeUrl: string, locale: Locale = "pt-PT") {
  const c = COPY[locale];
  const stats: [string, string][] = [
    [c.stats.sessions, fmtInt(p.sessions, locale)],
    [c.stats.volume, p.volume_kg >= 1000 ? `${fmtDec(p.volume_kg / 1000, locale)} t` : `${fmtInt(p.volume_kg, locale)} kg`],
    [c.stats.minutes, fmtInt(p.minutes, locale)]
  ];
  if (p.runs_km > 0) stats.push([c.stats.km, fmtDec(p.runs_km, locale)]);
  if (p.prs > 0) stats.push([c.stats.prs, fmtInt(p.prs, locale)]);

  const next = p.next_workout?.title
    ? `${p.next_workout.title}${typeof p.next_workout.day_number === "number" ? ` · ${c.weekdays[p.next_workout.day_number] ?? ""}` : ""}`
    : "";
  const sessions = fmtInt(p.sessions, locale);
  const headline = p.sessions > 0 ? c.headline(p.sessions, sessions) : c.headlineNone;
  const subject = p.sessions > 0 ? c.subject(firstName, p.sessions, sessions, p.prs) : c.subjectNone(firstName);
  const range = c.range(fmtDay(p.week_start, locale), fmtDay(p.week_end, locale));

  const cells = stats
    .map(([label, value]) => `<td style="padding:14px 10px;text-align:left;vertical-align:top">
        <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.5px">${esc(value)}</div>
        <div style="font-size:12px;color:#a1a1aa;margin-top:2px">${esc(label)}</div></td>`)
    .join("");

  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e4e4e7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="font-size:11px;font-weight:700;letter-spacing:3px;color:#71717a;padding-bottom:24px">AB FITNESS</td></tr>
<tr><td style="font-size:13px;color:#a1a1aa">${esc(range)}</td></tr>
<tr><td style="font-size:26px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;padding:6px 0 20px">${esc(headline)}</td></tr>
<tr><td style="background:#0b1120;border:1px solid rgba(255,255,255,0.08);border-radius:16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table></td></tr>
${p.streak > 0 ? `<tr><td style="font-size:14px;color:#e4e4e7;padding-top:20px">${esc(c.streak)} <strong style="color:#ffffff">${fmtInt(p.streak, locale)} ${c.days(p.streak)}</strong></td></tr>` : ""}
${acwrLine(p.acwr, locale) ? `<tr><td style="font-size:14px;color:#a1a1aa;padding-top:8px;line-height:1.5">${esc(acwrLine(p.acwr, locale))}</td></tr>` : ""}
${next ? `<tr><td style="font-size:14px;color:#e4e4e7;padding-top:8px">${esc(c.next)} <strong style="color:#ffffff">${esc(next)}</strong></td></tr>` : ""}
<tr><td style="padding-top:28px"><a href="${APP_URL}" style="display:inline-block;background:#ffffff;color:#000000;text-decoration:none;font-weight:600;font-size:14px;padding:13px 22px;border-radius:999px">${esc(c.cta)}</a></td></tr>
<tr><td style="font-size:11px;color:#52525b;padding-top:36px;line-height:1.6">${esc(c.why)}<br>
<a href="${unsubscribeUrl}" style="color:#a1a1aa">${esc(c.unsubscribe)}</a></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    headline,
    range,
    ...stats.map(([l, v]) => `${l}: ${v}`),
    p.streak > 0 ? `${c.streak} ${p.streak} ${c.days(p.streak)}` : "",
    acwrLine(p.acwr, locale),
    next ? `${c.next} ${next}` : "",
    "",
    APP_URL,
    `${c.unsubscribe}: ${unsubscribeUrl}`
  ].filter(Boolean).join("\n");

  return { subject, html, text };
}

async function unsubscribe(url: URL) {
  const uid = url.searchParams.get("unsubscribe") ?? "";
  const token = url.searchParams.get("t") ?? "";
  const ok = /^[0-9a-f-]{36}$/i.test(uid) && SECRET && safeEqual(token, await hmac(uid));
  if (ok) {
    await rest(`/rest/v1/profiles?id=eq.${uid}`, { method: "PATCH", body: JSON.stringify({ weekly_recap_opt_in: false }) });
  }
  const locale = normalizeLocale(url.searchParams.get("l"));
  const msg = ok ? COPY[locale].unsubscribed : COPY[locale].invalidLink;
  return new Response(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AB Fitness</title>
<body style="margin:0;background:#000;color:#fff;font-family:-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px">
<p style="max-width:360px;font-size:16px;line-height:1.5;text-align:center">${esc(msg)}</p></body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

async function sendOne(profile: { id: string; full_name?: string | null }, dryRun = false, testTo = "") {
  const payloadRes = await rest("/rest/v1/rpc/weekly_recap_payload", { method: "POST", body: JSON.stringify({ p_user: profile.id }) });
  if (!payloadRes.ok) return { id: profile.id, status: "payload_error" };
  const p = (await payloadRes.json()) as Payload;
  // Sem atividade nas últimas 4 semanas: não insistir
  if (!dryRun && (!p || p.active_last_28d === 0)) return { id: profile.id, status: "inactive" };

  const userRes = await rest(`/auth/v1/admin/users/${profile.id}`);
  const user = userRes.ok ? await userRes.json() : null;
  const email = user?.email;
  if (!email) return { id: profile.id, status: "no_email" };
  // Envio de teste: só segue se o e-mail da conta for exatamente o indicado
  if (testTo && String(email).toLowerCase() !== testTo.toLowerCase()) return { id: profile.id, status: "email_mismatch" };

  const firstName = String(profile.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const locale = normalizeLocale(user?.user_metadata?.locale);
  // `l` só escolhe a língua da página de confirmação; o token continua a cobrir apenas o id
  const unsubscribeUrl = `${SUPABASE_URL}/functions/v1/weekly-recap?unsubscribe=${profile.id}&t=${await hmac(profile.id)}&l=${locale}`;
  const mail = buildEmail(firstName, p, unsubscribeUrl, locale);
  if (dryRun) return { id: profile.id, status: "dry_run", subject: mail.subject, html: mail.html };

  const sendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [email],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
      }
    })
  });
  if (!sendRes.ok) return { id: profile.id, status: `resend_${sendRes.status}` };
  // O teste não conta como envio da semana: o resumo normal de segunda-feira continua a sair
  if (testTo) return { id: profile.id, status: "test_sent" };

  await rest(`/rest/v1/profiles?id=eq.${profile.id}`, {
    method: "PATCH",
    body: JSON.stringify({ weekly_recap_last_sent_at: new Date().toISOString() })
  });
  return { id: profile.id, status: "sent" };
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  if (url.searchParams.has("unsubscribe")) return unsubscribe(url);

  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 });
  if (!SECRET || !safeEqual(req.headers.get("x-recap-secret") ?? "", SECRET)) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }

  const body = await req.json().catch(() => ({}));
  if (typeof body?.testSendTo === "string" && typeof body.userId === "string" && UUID_RE.test(body.userId.trim())) {
    if (!RESEND_API_KEY) return new Response(JSON.stringify({ error: "RESEND_API_KEY em falta" }), { status: 503 });
    const profRes = await rest(`/rest/v1/profiles?id=eq.${encodeURIComponent(body.userId.trim())}&select=id,full_name`);
    const [profile] = profRes.ok ? await profRes.json() : [];
    if (!profile) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
    return new Response(JSON.stringify(await sendOne(profile, false, body.testSendTo.trim())), { headers: { "Content-Type": "application/json" } });
  }
  if (body?.dryRun && typeof body.userId === "string") {
    const targetUserId = body.userId.trim();
    if (!UUID_RE.test(targetUserId)) {
      return new Response(JSON.stringify({ error: "invalid_user_id" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }
    const profRes = await rest(`/rest/v1/profiles?id=eq.${encodeURIComponent(targetUserId)}&select=id,full_name`);
    const [profile] = profRes.ok ? await profRes.json() : [];
    if (!profile) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
    return new Response(JSON.stringify(await sendOne(profile, true)), { headers: { "Content-Type": "application/json" } });
  }

  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY em falta" }), { status: 503, headers: { "Content-Type": "application/json" } });
  }

  // Idempotente: quem já recebeu nos últimos 6 dias fica de fora (cron repetido não duplica)
  const cutoff = new Date(Date.now() - 6 * 86400000).toISOString();
  const listRes = await rest(
    `/rest/v1/profiles?select=id,full_name&weekly_recap_opt_in=eq.true&or=(weekly_recap_last_sent_at.is.null,weekly_recap_last_sent_at.lt.${cutoff})&limit=${BATCH_LIMIT}`
  );
  const profiles: { id: string; full_name?: string | null }[] = listRes.ok ? await listRes.json() : [];
  const results: { status: string }[] = [];
  for (const profile of profiles) {
    // Sequencial: o Resend limita pedidos por segundo; envios em paralelo davam 429
    results.push(await sendOne(profile).catch(() => ({ id: profile.id, status: "error" })));
  }
  const summary = results.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});
  return new Response(JSON.stringify({ processed: results.length, summary }), { headers: { "Content-Type": "application/json" } });
});
