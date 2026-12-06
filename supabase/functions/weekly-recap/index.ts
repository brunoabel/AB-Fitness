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

const fmtInt = (n: number) => Math.round(n).toLocaleString("pt-PT");
const fmtDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function acwrLine(acwr: number | null) {
  if (acwr === null) return "";
  if (acwr > 1.5) return `Carga ${acwr.toFixed(2)}× a média recente: semana pesada. Dá prioridade ao sono e não subas mais a carga.`;
  if (acwr < 0.8) return `Carga ${acwr.toFixed(2)}× a média recente: semana leve. Há margem para voltar ao ritmo.`;
  return `Carga ${acwr.toFixed(2)}× a média recente: dentro da zona ideal.`;
}

function buildEmail(firstName: string, p: Payload, unsubscribeUrl: string) {
  const stats: [string, string][] = [
    ["Treinos", fmtInt(p.sessions)],
    ["Volume", p.volume_kg >= 1000 ? `${(p.volume_kg / 1000).toFixed(1).replace(".", ",")} t` : `${fmtInt(p.volume_kg)} kg`],
    ["Minutos", fmtInt(p.minutes)]
  ];
  if (p.runs_km > 0) stats.push(["Km corridos", String(p.runs_km).replace(".", ",")]);
  if (p.prs > 0) stats.push(["Recordes", fmtInt(p.prs)]);

  const next = p.next_workout?.title
    ? `${p.next_workout.title}${typeof p.next_workout.day_number === "number" ? ` · ${WEEKDAYS[p.next_workout.day_number] ?? ""}` : ""}`
    : "";
  const headline = p.sessions > 0
    ? `${fmtInt(p.sessions)} ${p.sessions === 1 ? "treino" : "treinos"} na semana passada`
    : "Semana sem treinos registados";
  const subject = p.sessions > 0
    ? `${firstName ? `${firstName}, ` : ""}a tua semana: ${fmtInt(p.sessions)} ${p.sessions === 1 ? "treino" : "treinos"}${p.prs > 0 ? ` e ${p.prs} ${p.prs === 1 ? "recorde" : "recordes"}` : ""}`
    : `${firstName ? `${firstName}, ` : ""}esta semana é para voltar`;

  const cells = stats
    .map(([label, value]) => `<td style="padding:14px 10px;text-align:left;vertical-align:top">
        <div style="font-size:24px;font-weight:700;color:#ffffff;letter-spacing:-0.5px">${esc(value)}</div>
        <div style="font-size:12px;color:#a1a1aa;margin-top:2px">${esc(label)}</div></td>`)
    .join("");

  const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e4e4e7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="font-size:11px;font-weight:700;letter-spacing:3px;color:#71717a;padding-bottom:24px">AB FITNESS</td></tr>
<tr><td style="font-size:13px;color:#a1a1aa">${esc(fmtDay(p.week_start))} a ${esc(fmtDay(p.week_end))}</td></tr>
<tr><td style="font-size:26px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;padding:6px 0 20px">${esc(headline)}</td></tr>
<tr><td style="background:#0b1120;border:1px solid rgba(255,255,255,0.08);border-radius:16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table></td></tr>
${p.streak > 0 ? `<tr><td style="font-size:14px;color:#e4e4e7;padding-top:20px">Sequência atual: <strong style="color:#ffffff">${fmtInt(p.streak)} ${p.streak === 1 ? "dia" : "dias"}</strong></td></tr>` : ""}
${acwrLine(p.acwr) ? `<tr><td style="font-size:14px;color:#a1a1aa;padding-top:8px;line-height:1.5">${esc(acwrLine(p.acwr))}</td></tr>` : ""}
${next ? `<tr><td style="font-size:14px;color:#e4e4e7;padding-top:8px">Próximo treino: <strong style="color:#ffffff">${esc(next)}</strong></td></tr>` : ""}
<tr><td style="padding-top:28px"><a href="${APP_URL}" style="display:inline-block;background:#ffffff;color:#000000;text-decoration:none;font-weight:600;font-size:14px;padding:13px 22px;border-radius:999px">Abrir a AB Fitness</a></td></tr>
<tr><td style="font-size:11px;color:#52525b;padding-top:36px;line-height:1.6">Recebes este e-mail porque ativaste o resumo semanal na AB Fitness.<br>
<a href="${unsubscribeUrl}" style="color:#a1a1aa">Deixar de receber</a></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    headline,
    `${fmtDay(p.week_start)} a ${fmtDay(p.week_end)}`,
    ...stats.map(([l, v]) => `${l}: ${v}`),
    p.streak > 0 ? `Sequência atual: ${p.streak} dias` : "",
    acwrLine(p.acwr),
    next ? `Próximo treino: ${next}` : "",
    "",
    APP_URL,
    `Deixar de receber: ${unsubscribeUrl}`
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
  const msg = ok ? "Já não vais receber o resumo semanal. Podes voltar a ativá-lo no menu da app." : "Este link não é válido.";
  return new Response(
    `<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AB Fitness</title>
<body style="margin:0;background:#000;color:#fff;font-family:-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px">
<p style="max-width:360px;font-size:16px;line-height:1.5;text-align:center">${esc(msg)}</p></body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

async function sendOne(profile: { id: string; full_name?: string | null }, dryRun = false) {
  const payloadRes = await rest("/rest/v1/rpc/weekly_recap_payload", { method: "POST", body: JSON.stringify({ p_user: profile.id }) });
  if (!payloadRes.ok) return { id: profile.id, status: "payload_error" };
  const p = (await payloadRes.json()) as Payload;
  // Sem atividade nas últimas 4 semanas: não insistir
  if (!dryRun && (!p || p.active_last_28d === 0)) return { id: profile.id, status: "inactive" };

  const userRes = await rest(`/auth/v1/admin/users/${profile.id}`);
  const user = userRes.ok ? await userRes.json() : null;
  const email = user?.email;
  if (!email) return { id: profile.id, status: "no_email" };

  const firstName = String(profile.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const unsubscribeUrl = `${SUPABASE_URL}/functions/v1/weekly-recap?unsubscribe=${profile.id}&t=${await hmac(profile.id)}`;
  const mail = buildEmail(firstName, p, unsubscribeUrl);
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
