import {
  CARD_W,
  CARD_H,
  PAD,
  FONT,
  WHITE,
  MUTED,
  createShareCard,
  paintBackground,
  drawHeader,
  drawFooter,
  drawStatRow,
  text,
  wrapText,
  formatVolume,
  canvasToBlob,
  shareImageBlob
} from '../../utils/shareCardKit.js';
import { tr } from '../../i18n/tr.js';

/** Constrói os dados do cartão partilhável de acompanhamento do atleta (28 dias). */
export function buildAthleteReportCardContent({
  athleteContext = null,
  trainerName = '',
  volumeTrend = null,
  topPrs = [],
  programs = [],
  readiness = []
} = {}) {
  const athleteName = athleteContext?.profile?.full_name || tr('profile:card.atletaAbFitness');
  const cleanTrainer = typeof trainerName === 'string' ? trainerName.trim() : '';
  const trainerLine = cleanTrainer ? `Acompanhamento · ${cleanTrainer}` : tr('trainer:reportCard.abFitnessRelatorio28');

  const sessions28d = Math.max(0, Number(volumeTrend?.totalSessions28d) || 0);
  const totalVolumeKg = Math.max(0, Number(volumeTrend?.totalVolume28d) || 0);
  const volumeFormatted = formatVolume(totalVolumeKg);
  const deltaPct = volumeTrend?.deltaPct ?? null;
  const activeProgramsCount = (Array.isArray(programs) ? programs : []).filter((p) => p?.status === 'active').length;

  const scores = (Array.isArray(readiness) ? readiness : [])
    .map((r) => Number(r?.score))
    .filter((n) => Number.isFinite(n) && n > 0);
  const wearScore = Number(
    athleteContext?.recovery?.biometrics?.recovery_score ??
    athleteContext?.recovery?.biometrics?.sleep_score
  );
  const avgReadiness = scores.length > 0
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : (Number.isFinite(wearScore) && wearScore > 0 ? Math.round(wearScore) : null);

  const prs = (Array.isArray(topPrs) ? topPrs : []).slice(0, 3).map((p) => ({
    name: p.name?.length > 26 ? `${p.name.slice(0, 24)}…` : (p.name || tr('trainer:reportCard.exercicio')),
    setLabel: tr('trainer:reportCard.kg', { weightKg: p.weightKg, reps: p.reps }),
    e1rmLabel: `e1RM ${p.e1rm} kg`
  }));

  return {
    athleteName,
    trainerLine,
    sessions28d,
    totalVolumeKg,
    volumeFormatted,
    deltaPct,
    activeProgramsCount,
    avgReadiness,
    prs
  };
}

/** Desenha o cartão 9:16 do relatório mensal/28d do atleta em PNG para iOS Share Sheet / Desktop. */
export async function renderAthleteReportCard(content, { aspectRatio = 'story' } = {}) {
  const { canvas, ctx, logo } = await createShareCard({ aspectRatio });
  paintBackground(ctx, { glowY: CARD_H * 0.34, width: CARD_W, height: CARD_H });
  drawHeader(ctx, logo);

  text(ctx, content.trainerLine.toUpperCase(), PAD, 290, {
    size: 26,
    weight: 700,
    color: MUTED,
    spacing: 4
  });

  const nameLines = wrapText(ctx, content.athleteName, CARD_W - PAD * 2, 2, `700 72px ${FONT}`);
  nameLines.forEach((line, i) => {
    text(ctx, line, PAD, 378 + i * 84, { size: 72, weight: 700, color: WHITE });
  });

  const heroY = nameLines.length > 1 ? 650 : 590;
  if (content.totalVolumeKg > 0) {
    text(ctx, tr('trainer:reportCard.volumeNosUltimos28'), PAD, heroY, {
      size: 26,
      weight: 700,
      color: MUTED,
      spacing: 4
    });
    text(ctx, `${content.volumeFormatted.value} ${content.volumeFormatted.unit}`, PAD, heroY + 132, {
      size: 132,
      weight: 700,
      color: WHITE
    });
  } else {
    text(ctx, tr('trainer:reportCard.sessoesNosUltimos28'), PAD, heroY, {
      size: 26,
      weight: 700,
      color: MUTED,
      spacing: 4
    });
    text(ctx, String(content.sessions28d), PAD, heroY + 132, {
      size: 132,
      weight: 700,
      color: WHITE
    });
  }

  if (content.deltaPct !== null) {
    const sign = content.deltaPct >= 0 ? `+${content.deltaPct}%` : `${content.deltaPct}%`;
    text(ctx, tr('trainer:reportCard.faceASemanaAnterior', { sign: sign }), PAD, heroY + 190, {
      size: 32,
      weight: 600,
      color: content.deltaPct >= 0 ? '#73D083' : MUTED
    });
  }

  const statY = heroY + 300;
  const thirdCol = content.avgReadiness != null
    ? [tr('trainer:reportCard.prontidaoMedia'), `${content.avgReadiness}%`]
    : ['FICHAS ATIVAS', String(content.activeProgramsCount)];
  drawStatRow(
    ctx,
    [
      [tr('trainer:reportCard.sessoes28d'), String(content.sessions28d)],
      ['TONELAGEM', `${content.volumeFormatted.value} ${content.volumeFormatted.unit}`],
      thirdCol
    ],
    statY
  );

  if (content.prs.length > 0) {
    const prStartY = statY + 210;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, prStartY - 40);
    ctx.lineTo(CARD_W - PAD, prStartY - 40);
    ctx.stroke();

    text(ctx, 'TOP RECORDES ESTIMADOS (28D)', PAD, prStartY, {
      size: 24,
      weight: 700,
      color: MUTED,
      spacing: 3
    });

    content.prs.forEach((pr, idx) => {
      const rowY = prStartY + 72 + idx * 82;
      text(ctx, pr.name, PAD, rowY, { size: 32, weight: 600, color: WHITE });
      text(ctx, `${pr.setLabel}  ·  ${pr.e1rmLabel}`, CARD_W - PAD, rowY, {
        size: 28,
        weight: 600,
        color: MUTED,
        align: 'right'
      });
    });
  }

  drawFooter(ctx);
  return canvasToBlob(canvas);
}

/** Gera e partilha o relatório visual do atleta (Share Sheet no iOS / download no Desktop). */
export async function shareAthleteReportCard(params) {
  const content = buildAthleteReportCardContent(params);
  const blob = await renderAthleteReportCard(content);
  const slug = content.athleteName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'atleta';
  return shareImageBlob(blob, `ab-fitness-relatorio-${slug}.png`);
}
