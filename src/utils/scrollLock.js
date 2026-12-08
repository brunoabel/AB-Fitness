/**
 * Bloqueio do scroll do documento partilhado por todas as folhas e modais.
 * O iOS (WKWebView) ignora overflow:hidden no body, por isso o body fica fixo na posição atual (position: fixed com
 * top negativo) e o scroll é reposto ao libertar. Com folhas sobrepostas (uma a sair, outra a entrar) só se liberta
 * quando a última fecha.
 */
let locks = 0;
let savedY = 0;

export function lockBodyScroll() {
  if (typeof document === 'undefined') return;
  locks += 1;
  if (locks === 1) {
    savedY = window.scrollY || 0;
    const s = document.body.style;
    s.position = 'fixed';
    s.top = `-${savedY}px`;
    s.left = '0';
    s.right = '0';
    s.width = '100%';
    s.overflow = 'hidden';
    // Os gestos de página (abas, puxar para atualizar) ficam parados enquanto há uma folha aberta
    document.body.dataset.scrollLocked = '1';
  }
}

export function unlockBodyScroll() {
  if (typeof document === 'undefined') return;
  locks = Math.max(0, locks - 1);
  if (locks === 0) {
    const s = document.body.style;
    s.position = '';
    s.top = '';
    s.left = '';
    s.right = '';
    s.width = '';
    s.overflow = '';
    delete document.body.dataset.scrollLocked;
    window.scrollTo({ top: savedY, left: 0, behavior: 'instant' });
  }
}
