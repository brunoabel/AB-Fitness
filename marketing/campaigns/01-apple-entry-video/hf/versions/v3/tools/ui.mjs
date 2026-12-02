// UI do AB Fitness reconstruída a partir do código real (dados fictícios aprovados no script.md).
// Medidas em pt do app (390 x 866); cada instância aplica `zoom` para a escala do plano.
// Fontes: src/components/workout/WorkoutHeader.jsx, FocusExerciseCard.jsx, SetInputToolbar.jsx,
// ios/App/RestTimerWidget/RestTimerLiveActivity.swift (cores RestStyle e layout).

export const FONTS = `
@font-face { font-family: 'Plus Jakarta Sans'; font-weight: 500 800; src: url('assets/fonts/plus-jakarta-sans-latin.woff2') format('woff2'); }
@font-face { font-family: 'Inter'; font-weight: 400 700; src: url('assets/fonts/inter-latin.woff2') format('woff2'); }`;

const ic = (d, s = 16, w = 1.75, extra = '') =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const ICON = {
  chevL: '<path d="m15 18-6-6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  lock: '<rect width="16" height="11" x="4" y="11" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  flash: '<path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><line x1="6" x2="18" y1="6" y2="6"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  del: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z"/><line x1="18" x2="12" y1="9" y2="15"/><line x1="12" x2="18" y1="9" y2="15"/>'
};
export const icon = ic;

export const UI_CSS = `
.u-screen { position: absolute; left: 0; top: 0; width: 390px; height: 866px; background: #000; overflow: hidden; color: #fff; font-family: 'Inter', sans-serif; -webkit-font-smoothing: antialiased; }
.u-screen * { box-sizing: border-box; }
.u-disp { font-family: 'Plus Jakarta Sans', 'Inter', sans-serif; }
.u-tab { font-variant-numeric: tabular-nums; }
.u-status { position: absolute; left: 0; right: 0; top: 0; height: 47px; display: flex; align-items: center; justify-content: space-between; padding: 6px 30px 0 34px; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
.u-status-r { display: flex; align-items: center; gap: 6px; }
.u-bars { display: flex; align-items: flex-end; gap: 1.5px; height: 11px; }
.u-bars i { display: block; width: 3px; background: #fff; border-radius: 1px; }
.u-batt { width: 25px; height: 12px; border: 1.2px solid rgba(255,255,255,0.45); border-radius: 3.5px; padding: 1.5px; position: relative; }
.u-batt i { display: block; height: 100%; width: 78%; background: #fff; border-radius: 1.5px; }
.u-head { position: absolute; left: 0; right: 0; top: 47px; height: 58px; background: rgba(0,0,0,0.8); border-bottom: 1px solid rgba(255,255,255,0.06); }
.u-head-row { height: 56px; padding: 0 12px; display: flex; align-items: center; justify-content: space-between; }
.u-pause { display: flex; align-items: center; gap: 2px; font-size: 12px; font-weight: 600; color: #8e929f; padding: 8px; }
.u-hud { display: flex; flex-direction: column; align-items: center; text-align: center; position: absolute; left: 0; right: 0; top: 9px; }
.u-hud-t { font-size: 11px; font-weight: 500; color: #8e929f; letter-spacing: -0.01em; }
.u-hud-r { position: relative; display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 2px; font-size: 12px; color: #767a87; height: 32px; }
.u-hud-r b { font-family: 'Plus Jakarta Sans'; font-weight: 600; color: #fff; letter-spacing: -0.02em; }
.u-rest { position: absolute; left: 50%; top: 0; height: 32px; padding: 0 10px; border-radius: 999px; background: #0a1128; border: 1px solid rgba(43,74,122,0.8); display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #fff; white-space: nowrap; }
.u-head-rt { display: flex; align-items: center; gap: 6px; }
.u-iconbtn { width: 44px; height: 44px; border-radius: 999px; display: flex; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,0.08); color: #8e929f; }
.u-iconbtn.on { background: #1d3557; color: #fff; border-color: #2b4a7a; }
.u-donebtn { height: 44px; padding: 0 16px; border-radius: 999px; background: #fff; color: #000; display: flex; align-items: center; }
.u-prog { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255,255,255,0.04); }
.u-prog i { display: block; height: 100%; background: #fff; }
.u-title { position: absolute; left: 16px; right: 112px; top: 121px; }
.u-target { font-size: 12px; font-weight: 500; color: #8e929f; display: block; }
.u-h2 { font-size: 24px; font-weight: 700; letter-spacing: -0.025em; line-height: 1.22; margin-top: 4px; }
.u-video { position: absolute; right: 16px; top: 124px; height: 44px; padding: 0 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.04); color: #dee0e5; display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
.u-video-on { position: absolute; inset: -1px; border-radius: 999px; background: #1d3557; border: 1px solid #2b4a7a; color: #fff; display: flex; align-items: center; justify-content: center; gap: 6px; opacity: 0; }
.u-hint { position: absolute; left: 16px; right: 16px; top: 217px; height: 38px; background: rgba(10,17,40,0.8); border-left: 2px solid #2b4a7a; border-radius: 0 12px 12px 0; padding: 0 14px; display: flex; align-items: center; font-size: 12px; font-weight: 600; }
.u-card { position: absolute; left: 16px; right: 16px; top: 271px; height: 226px; border-radius: 24px; background: rgba(10,17,40,0.7); border: 1px solid #2b4a7a; }
.u-card-row { position: absolute; left: 20px; right: 20px; top: 20px; height: 24px; display: flex; align-items: center; justify-content: space-between; }
.u-card-l { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; }
.u-chip { padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 500; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); color: #dee0e5; }
.u-card-r { display: flex; align-items: center; gap: 4px; color: #767a87; }
.u-last { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 500; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); color: #b9bcc6; }
.u-cols { position: absolute; left: 20px; right: 20px; top: 64px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.u-col { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.u-lab { font-size: 11px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: #8e929f; }
.u-ctrl { display: flex; align-items: center; justify-content: center; gap: 4px; width: 100%; }
.u-pm { width: 38px; height: 38px; border-radius: 999px; background: rgba(255,255,255,0.06); color: #dee0e5; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.u-field { position: relative; width: 70px; height: 48px; border-radius: 12px; }
.u-field-bg { position: absolute; inset: 0; border-radius: 12px; background: rgba(255,255,255,0.05); opacity: 0; }
.u-val { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: 'Plus Jakarta Sans'; font-size: 28px; font-weight: 700; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.u-ph { color: #4a4d57; }
.u-caret { position: absolute; top: 11px; width: 2px; height: 26px; background: #fff; border-radius: 1px; opacity: 0; }
.u-cta { position: absolute; left: 20px; right: 20px; top: 154px; height: 52px; border-radius: 999px; background: #fff; color: #000; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 600; }
.u-list-h { position: absolute; left: 20px; right: 20px; top: 521px; display: flex; justify-content: space-between; font-size: 11px; }
.u-list-h span:first-child { font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: #767a87; }
.u-list-h span:last-child { color: #8e929f; }
.u-list { position: absolute; left: 16px; right: 16px; top: 545px; border-radius: 16px; background: #070709; border: 1px solid rgba(255,255,255,0.06); overflow: hidden; }
.u-row { position: relative; height: 52px; padding: 0 12px 0 16px; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid rgba(255,255,255,0.06); }
.u-row:first-child { border-top: 0; }
.u-row.sel { background: rgba(29,53,87,0.2); box-shadow: inset 2px 0 0 #2b4a7a; }
.u-row-n { width: 24px; font-family: 'Plus Jakarta Sans'; font-size: 12px; font-weight: 600; color: #767a87; }
.u-row-m { font-family: 'Plus Jakarta Sans'; font-size: 14px; color: #767a87; font-variant-numeric: tabular-nums; flex: 1; text-align: right; padding-right: 14px; }
.u-row-m.w { color: #fff; font-weight: 600; }
.u-tick { width: 28px; height: 28px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.25); display: flex; align-items: center; justify-content: center; color: transparent; }
.u-tick.on { background: #1d3557; border-color: #2b4a7a; color: #fff; }
.u-touch { position: absolute; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 999px; background: rgba(255,255,255,0.16); border: 1.5px solid rgba(255,255,255,0.5); opacity: 0; }
/* teclado e barra de atalhos */
.u-kb { position: absolute; left: 0; right: 0; top: 590px; height: 276px; }
.u-tb { position: absolute; left: 0; right: 0; top: 0; height: 60px; background: #0a1128; border-top: 1px solid rgba(255,255,255,0.08); padding: 8px 12px; }
.u-tb-set { position: absolute; left: 12px; right: 12px; top: 8px; height: 44px; display: flex; align-items: center; justify-content: space-between; }
.u-tb-l { display: flex; align-items: center; gap: 6px; }
.u-tbb { height: 44px; min-width: 52px; padding: 0 13px; border-radius: 999px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.08); color: #fff; font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 6px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.u-tbb.ok { background: rgba(255,255,255,0.08); min-width: 50px; }
.u-tbb.fin { background: #fff; color: #000; border-color: #fff; padding: 0 15px; }
.u-keys { position: absolute; left: 0; right: 0; top: 60px; bottom: 0; background: #0e0f12; padding: 8px 6px 30px; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 46px; gap: 7px 6px; }
.u-key { border-radius: 7px; background: #2c2e35; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 24px; font-weight: 400; line-height: 1; }
.u-key small { font-size: 9px; font-weight: 600; letter-spacing: 0.12em; color: #b9bcc6; margin-top: 2px; }
.u-key.fn { background: transparent; }
/* ecrã bloqueado + Live Activity (RestTimerLiveActivity.swift) */
.u-lock-ic { position: absolute; left: 0; right: 0; top: 56px; display: flex; justify-content: center; color: rgba(255,255,255,0.9); }
.u-date { position: absolute; left: 0; right: 0; top: 84px; text-align: center; font-size: 17px; font-weight: 600; color: rgba(255,255,255,0.82); letter-spacing: -0.01em; }
.u-clock { position: absolute; left: 0; right: 0; top: 102px; text-align: center; font-family: 'Plus Jakarta Sans'; font-size: 88px; font-weight: 700; letter-spacing: -0.04em; line-height: 1; color: rgba(255,255,255,0.96); }
.u-la { position: absolute; left: 12px; right: 12px; border-radius: 24px; background: #0e0f12; border: 1px solid rgba(255,255,255,0.08); padding: 12px 16px; }
.u-la-row { display: flex; align-items: center; gap: 12px; }
.u-badge { width: 40px; height: 40px; border-radius: 11px; background: #1d3557; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.u-badge img { width: 28px; height: 28px; }
.u-la-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.u-la-k { font-size: 10px; font-weight: 700; letter-spacing: 0.11em; color: #9e9e9e; white-space: nowrap; }
.u-la-n { font-size: 15px; font-weight: 600; white-space: nowrap; letter-spacing: -0.01em; overflow: hidden; text-overflow: ellipsis; }
.u-la-i { font-size: 12px; font-weight: 500; color: #9e9e9e; white-space: nowrap; }
.u-la-t { position: relative; width: 96px; height: 40px; flex-shrink: 0; }
.u-la-t span { position: absolute; right: 0; top: 0; font-family: 'Plus Jakarta Sans'; font-size: 36px; font-weight: 700; line-height: 40px; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.u-bar { height: 9px; border-radius: 999px; background: rgba(255,255,255,0.12); overflow: hidden; margin-top: 10px; }
.u-bar i { display: block; height: 100%; width: 100%; background: #fff; border-radius: 999px; transform-origin: 0 50%; }
.u-la-btns { display: flex; gap: 8px; margin-top: 10px; }
.u-la-b { flex: 1; height: 32px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }
.u-la-b.add { background: rgba(255,255,255,0.14); color: #fff; }
.u-la-b.skip { background: #fff; color: #000; }
.u-pronto { display: inline-flex; align-items: center; gap: 5px; font-size: 14px; font-weight: 700; white-space: nowrap; }
.u-pronto i { width: 17px; height: 17px; border-radius: 999px; background: #fff; color: #000; display: inline-flex; align-items: center; justify-content: center; }
.u-lock-btn { position: absolute; top: 788px; width: 50px; height: 50px; border-radius: 999px; background: rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; color: #fff; }
.u-home { position: absolute; left: 50%; top: 852px; width: 134px; height: 5px; margin-left: -67px; border-radius: 999px; background: rgba(255,255,255,0.85); }
/* Dynamic Island */
.u-di { position: absolute; left: 50%; top: 11px; width: 170px; height: 37px; margin-left: -85px; border-radius: 999px; background: #000; border: 1px solid rgba(255,255,255,0.28); display: flex; align-items: center; justify-content: space-between; padding: 0 11px 0 13px; }
.u-di img { width: 15px; height: 15px; }
.u-di-r { display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; position: relative; }
.u-ring { display: block; transform: rotate(-90deg); }
`;

export const statusBar = (time = '18:46') => `
  <div class="u-status"><span class="u-tab">${time}</span><span class="u-status-r"><span class="u-bars"><i style="height:4px"></i><i style="height:6px"></i><i style="height:8.5px"></i><i style="height:11px"></i></span>
  <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.2 5.6 8.6a3.4 3.4 0 0 1 4.8 0Z M3.6 6.6a6.3 6.3 0 0 1 8.8 0l-1.3 1.4a4.4 4.4 0 0 0-6.2 0Z M1.4 4.3a9.4 9.4 0 0 1 13.2 0l-1.3 1.4a7.5 7.5 0 0 0-10.6 0Z" fill="#fff"/></svg>
  <span class="u-batt"><i></i></span></span></div>`;

export const ring = (id, size = 14, r = 6, stroke = 2, progress = 0) => {
  const c = +(2 * Math.PI * r).toFixed(3);
  return `<svg class="u-ring" width="${size}" height="${size}" viewBox="0 0 ${2 * r + stroke + 2} ${2 * r + stroke + 2}"><circle cx="${r + stroke / 2 + 1}" cy="${r + stroke / 2 + 1}" r="${r}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="${stroke}"/><circle ${id ? `id="${id}"` : ''} cx="${r + stroke / 2 + 1}" cy="${r + stroke / 2 + 1}" r="${r}" fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - progress)).toFixed(3)}"/></svg>`;
};
export const ringC = (r = 6) => +(2 * Math.PI * r).toFixed(3);

// Ecrã do treino ativo em modo foco (Série 2 de 4, campos vazios com a carga anterior como placeholder)
export function workScreen(p, o = {}) {
  const { headerExtra = '', cardExtra = '', screenExtra = '', weight = '<span class="u-ph">60</span>', reps = '<span class="u-ph">8</span>' } = o;
  return `
  ${statusBar('18:46')}
  <div class="u-head" id="${p}-head"><div class="u-head-row">
    <div class="u-pause">${ic(ICON.chevL, 16)}<span>Pausar</span></div>
    <div class="u-head-rt"><div class="u-iconbtn on">${ic(ICON.layers, 16)}</div><div class="u-donebtn">${ic(ICON.check, 16, 2.25)}</div></div>
  </div>
  <div class="u-hud"><span class="u-hud-t">Peito e Tríceps</span>
    <div class="u-hud-r"><span id="${p}-hudn" style="display:flex;gap:6px;align-items:center"><b class="u-tab">12:48</b><span>·</span><span>1/4 séries</span></span>${headerExtra}</div>
  </div>
  <div class="u-prog"><i id="${p}-prog" style="width:25%"></i></div></div>
  <div class="u-title"><span class="u-target">Peito</span><div class="u-h2">Supino Reto com Barra</div></div>
  <div class="u-video" id="${p}-vbtn" data-layout-allow-overlap>${ic('<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>', 14)}<span>Vídeo</span><div class="u-video-on" id="${p}-von">${ic('<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>', 14)}<span>Vídeo</span></div></div>
  <div class="u-hint">Meta de hoje: Subir carga</div>
  <div class="u-card" id="${p}-card">
    <div class="u-card-row"><div class="u-card-l"><span id="${p}-serie" style="position:relative;display:inline-block;width:78px;height:16px"><span id="${p}-s2" style="position:absolute;left:0;top:0">Série 2 de 4</span><span id="${p}-s3" style="position:absolute;left:0;top:0;opacity:0">Série 3 de 4</span></span><span class="u-chip">Normal</span></div>
      <div class="u-card-r"><span class="u-last u-tab">Última: 60×8</span><span style="width:30px;display:flex;justify-content:center">${ic(ICON.trash, 14)}</span></div></div>
    <div class="u-cols">
      <div class="u-col"><span class="u-lab">Carga (kg)</span><div class="u-ctrl"><div class="u-pm">${ic(ICON.minus, 16, 2)}</div><div class="u-field"><div class="u-field-bg" id="${p}-wbg"></div><div class="u-val" id="${p}-wv">${weight}</div></div><div class="u-pm">${ic(ICON.plus, 16, 2)}</div></div></div>
      <div class="u-col"><span class="u-lab">Repetições</span><div class="u-ctrl"><div class="u-pm">${ic(ICON.minus, 16, 2)}</div><div class="u-field"><div class="u-field-bg" id="${p}-rbg"></div><div class="u-val" id="${p}-rv">${reps}</div></div><div class="u-pm">${ic(ICON.plus, 16, 2)}</div></div></div>
    </div>
    <div class="u-cta" id="${p}-cta">${ic(ICON.check, 16, 2.25)}<span id="${p}-ctat" style="position:relative;display:inline-block;width:116px;height:18px"><span id="${p}-c2" style="position:absolute;left:0;top:0;white-space:nowrap">Concluir série 2</span><span id="${p}-c3" style="position:absolute;left:0;top:0;white-space:nowrap;opacity:0">Concluir série 3</span></span></div>
    ${cardExtra}
  </div>
  <div class="u-list-h"><span>Séries</span><span>Descanso 90s</span></div>
  <div class="u-list">
    <div class="u-row"><span class="u-row-n">1</span><span class="u-row-m w">60 kg × 8</span><span class="u-tick on">${ic(ICON.check, 14, 2.5)}</span></div>
    <div class="u-row sel" id="${p}-r2"><span class="u-row-n" style="color:#dee0e5">2</span><span class="u-row-m" style="position:relative"><span id="${p}-r2a">Ant: 60×8</span><span id="${p}-r2b" class="w" style="position:absolute;right:14px;top:0;opacity:0;color:#fff;font-weight:600">65 kg × 8</span></span><span class="u-tick" style="position:relative">${ic(ICON.check, 14, 2.5)}<span id="${p}-r2t" class="u-tick on" style="position:absolute;inset:-1px;opacity:0">${ic(ICON.check, 14, 2.5)}</span></span></div>
    <div class="u-row"><span class="u-row-n">3</span><span class="u-row-m">Ant: 60×8</span><span class="u-tick">${ic(ICON.check, 14, 2.5)}</span></div>
    <div class="u-row"><span class="u-row-n">4</span><span class="u-row-m">Ant: 60×8</span><span class="u-tick">${ic(ICON.check, 14, 2.5)}</span></div>
  </div>
  ${screenExtra}`;
}

// Live Activity no ecrã bloqueado. state: 'done' (estado final) ou 'active' (com +15s e Saltar)
export function liveActivity(p, state, o = {}) {
  const logo = `<div class="u-badge"><img src="assets/ab-logo-branco.svg" alt=""></div>`;
  if (state === 'done') {
    return `<div class="u-la" id="${p}-la" style="top:${o.top ?? 600}px">
      <div class="u-la-row">${logo}<div class="u-la-mid"><span class="u-la-k">DESCANSO CONCLUÍDO</span><span class="u-la-n" style="font-size:12.5px">Hora da série 2 · Supino Reto com Barra</span></div>
      <span class="u-pronto"><i>${ic(ICON.check, 11, 3.2)}</i>Pronto</span></div>
      <div class="u-bar"><i></i></div></div>`;
  }
  return `<div class="u-la" id="${p}-la" style="top:${o.top ?? 560}px">
    <div class="u-la-row">${logo}<div class="u-la-mid"><span class="u-la-k">A SEGUIR</span><span class="u-la-n">Supino Reto com Barra</span><span class="u-la-i">Série 3 de 4 · 65 kg × 8</span></div>
    <div class="u-la-t" id="${p}-lat">${o.time || ''}</div></div>
    <div class="u-bar"><i id="${p}-labar"></i></div>
    <div class="u-la-btns"><div class="u-la-b add" id="${p}-add">+15s</div><div class="u-la-b skip" id="${p}-skip">Saltar</div></div>
    ${o.extra || ''}</div>`;
}

export function lockScreen(p, o = {}) {
  return `
  ${statusBar('18:47')}
  <div class="u-lock-ic">${ic(ICON.lock, 18, 2)}</div>
  <div class="u-date">Terça-feira, 1 de dezembro</div>
  <div class="u-clock">18:47</div>
  ${o.la || ''}
  <div class="u-lock-btn" style="left:46px">${ic(ICON.flash, 20, 1.9)}</div>
  <div class="u-lock-btn" style="left:294px">${ic(ICON.camera, 20, 1.9)}</div>
  <div class="u-home"></div>
  ${o.di || ''}`;
}

// Dynamic Island compacta: logo à esquerda, anel e contagem/“Pronto” à direita
export function diCompact(p, trailing, o = {}) {
  return `<div class="u-di" id="${p}-di" style="${o.style || ''}"><img src="assets/ab-logo-branco.svg" alt=""><div class="u-di-r">${ring(`${p}-diring`, 14, 6, 2, o.progress ?? 1)}${trailing}</div></div>`;
}

export const words = (text, cls = 'w') =>
  text.split(' ').map((w) => `<span class="${cls}">${w}</span>`).join(' ');
