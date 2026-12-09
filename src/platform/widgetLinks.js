/**
 * Links dos widgets do iOS (abfitness://open?tab=...). Abrem um separador sem recarregar a app.
 * Com a app fechada o pedido chega antes de o React montar: fica guardado até o App.jsx o ler.
 */
export const WIDGET_TABS = new Set(['dashboard', 'running']);
const PENDING_TAB_KEY = 'ab_widget_pending_tab';
/** Secções do Início a que um widget pode levar (focus=...) e a âncora no DOM. */
const FOCUS_ANCHORS = { reminders: 'daily-reminders' };

/** Destino pedido por um link de widget ({ tab, anchor }), ou null se o link não é de widget (lógica pura). */
export function widgetTargetForLink(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'abfitness:') return null;
    const raw = url.searchParams.get('tab') || 'dashboard';
    const tab = WIDGET_TABS.has(raw) ? raw : 'dashboard';
    const anchor = tab === 'dashboard' ? FOCUS_ANCHORS[url.searchParams.get('focus')] || null : null;
    return { tab, anchor };
  } catch {
    return null;
  }
}

export function openWidgetTarget(target) {
  try {
    sessionStorage.setItem(PENDING_TAB_KEY, JSON.stringify(target));
  } catch {}
  window.dispatchEvent(new CustomEvent('ab:navigate', { detail: target }));
}

export function consumePendingWidgetTarget() {
  try {
    const raw = sessionStorage.getItem(PENDING_TAB_KEY);
    sessionStorage.removeItem(PENDING_TAB_KEY);
    const target = JSON.parse(raw || 'null');
    if (!target || !WIDGET_TABS.has(target.tab)) return null;
    return { tab: target.tab, anchor: Object.values(FOCUS_ANCHORS).includes(target.anchor) ? target.anchor : null };
  } catch {
    return null;
  }
}
