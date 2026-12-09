// Edge Function error-digest: alerta diário por e-mail com os erros da app nas últimas 24 h (public.client_errors).
//
// POST (pg_cron, cabeçalho x-digest-secret)  -> envia o resumo se houver erros; sem erros não envia nada
//      body { dryRun: true }                  -> devolve o resumo sem enviar
//
// Segredos: RESEND_API_KEY, ERROR_DIGEST_SECRET, ERROR_DIGEST_TO (e-mail de destino; vários separados por vírgula),
// opcional RECAP_FROM. Publicar com --no-verify-jwt. Agendar no pg_cron (exemplo no fim do ficheiro).

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const SECRET = Deno.env.get("ERROR_DIGEST_SECRET") ?? "";
const TO = (Deno.env.get("ERROR_DIGEST_TO") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const FROM = Deno.env.get("RECAP_FROM") ?? "AB Fitness <no-reply@abfitness.app>";
const FETCH_TIMEOUT_MS = 8000;
const MAX_ROWS = 5000;
const MAX_GROUPS_IN_EMAIL = 15;

type Row = { user_id: string | null; message: string; platform: string | null; app_version: string | null; created_at: string };
type Group = { key: string; message: string; count: number; users: Set<string>; platforms: Set<string>; versions: Set<string>; isNew: boolean };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Igual a src/utils/clientErrorGroups.js (errorGroupKey): manter as duas em sincronia
function errorGroupKey(message: string) {
  return String(message || "")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/-[A-Za-z0-9_]{8}\.js/g, "-<hash>.js")
    .replace(/\d+/g, "#")
    .trim();
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

async function loadRows(): Promise<Row[]> {
  // 8 dias: as últimas 24 h e os 7 dias antes, para marcar o que é novo
  const since = new Date(Date.now() - 8 * 86400000).toISOString();
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/client_errors?select=user_id,message,platform,app_version,created_at&created_at=gte.${since}&order=created_at.desc&limit=${MAX_ROWS}`,
    {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` }
    }
  );
  if (!res.ok) throw new Error(`client_errors ${res.status}`);
  return await res.json();
}

function summarize(rows: Row[]) {
  const dayAgo = Date.now() - 86400000;
  const olderKeys = new Set<string>();
  const groups = new Map<string, Group>();
  let total = 0;
  const people = new Set<string>();
  for (const r of rows) {
    const key = errorGroupKey(r.message);
    if (new Date(r.created_at).getTime() < dayAgo) {
      olderKeys.add(key);
      continue;
    }
    total += 1;
    if (r.user_id) people.add(r.user_id);
    let g = groups.get(key);
    if (!g) {
      g = { key, message: r.message, count: 0, users: new Set(), platforms: new Set(), versions: new Set(), isNew: false };
      groups.set(key, g);
    }
    g.count += 1;
    if (r.user_id) g.users.add(r.user_id);
    if (r.platform) g.platforms.add(r.platform);
    if (r.app_version) g.versions.add(r.app_version);
  }
  const list = [...groups.values()].map((g) => ({ ...g, isNew: !olderKeys.has(g.key) }));
  // Novos primeiro, depois os que afetam mais pessoas
  list.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.users.size - a.users.size || b.count - a.count);
  return { total, people: people.size, groups: list, newCount: list.filter((g) => g.isNew).length };
}

function buildEmail(s: ReturnType<typeof summarize>) {
  const subject = `AB Fitness: ${s.total} erros em 24 h${s.newCount ? `, ${s.newCount} novos` : ""}`;
  const shown = s.groups.slice(0, MAX_GROUPS_IN_EMAIL);
  const line = (g: (typeof shown)[number]) =>
    `${g.isNew ? "NOVO · " : ""}${g.count}x · ${g.users.size} pessoas · ${[...g.platforms].join(", ") || "?"} · versão ${[...g.versions].join(", ") || "?"}`;
  const items = shown
    .map(
      (g) =>
        `<li style="margin:0 0 14px"><div style="color:#fff;font-size:14px">${escapeHtml(g.message)}</div>` +
        `<div style="color:#a1a1aa;font-size:12px;margin-top:4px">${escapeHtml(line(g))}</div></li>`
    )
    .join("");
  const more = s.groups.length > shown.length ? `<p style="color:#a1a1aa;font-size:12px">E mais ${s.groups.length - shown.length} erros distintos.</p>` : "";
  const html =
    `<div style="background:#000;color:#e4e4e7;font-family:system-ui,sans-serif;padding:24px">` +
    `<p style="font-size:15px;margin:0 0 16px">${s.total} ocorrências, ${s.groups.length} erros distintos, ${s.people} pessoas afetadas nas últimas 24 h.</p>` +
    `<ul style="padding-left:18px;margin:0">${items}</ul>${more}` +
    `<p style="color:#a1a1aa;font-size:12px;margin-top:20px">Stack e detalhes: painel de admin, separador Erros.</p></div>`;
  const text = [`${s.total} ocorrências, ${s.groups.length} erros distintos, ${s.people} pessoas nas últimas 24 h.`, "", ...shown.map((g) => `- ${g.message}\n  ${line(g)}`)].join("\n");
  return { subject, html, text };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 });
  if (!SECRET || !safeEqual(req.headers.get("x-digest-secret") ?? "", SECRET)) return json({ error: "unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  let summary;
  try {
    summary = summarize(await loadRows());
  } catch (e) {
    return json({ error: String((e as Error).message) }, 502);
  }
  if (summary.total === 0) return json({ sent: false, reason: "sem_erros" });

  const mail = buildEmail(summary);
  if (body?.dryRun) return json({ sent: false, dryRun: true, subject: mail.subject, text: mail.text });
  if (!RESEND_API_KEY || TO.length === 0) return json({ error: "RESEND_API_KEY ou ERROR_DIGEST_TO em falta" }, 503);

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: TO, subject: mail.subject, html: mail.html, text: mail.text })
  });
  if (!res.ok) return json({ error: `resend_${res.status}` }, 502);
  return json({ sent: true, total: summary.total, groups: summary.groups.length });
});

// Agendamento (SQL Editor, uma vez; o segredo fica no Vault):
//   select vault.create_secret('<ERROR_DIGEST_SECRET>', 'error_digest_secret');
//   select cron.schedule('error-digest-daily', '0 8 * * *', $$
//     select net.http_post(
//       url := 'https://tegdtjmglvrvgerrtivx.supabase.co/functions/v1/error-digest',
//       headers := jsonb_build_object(
//         'Content-Type', 'application/json',
//         'x-digest-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'error_digest_secret')
//       ),
//       body := '{}'::jsonb
//     );
//   $$);
