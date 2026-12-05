/**
 * Bloqueio do scroll do <body> partilhado por todas as folhas e modais.
 * Com folhas sobrepostas (uma a sair na animação do AnimatePresence, outra a entrar), guardar e repor o valor
 * anterior deixava o body preso em 'hidden' até reiniciar a app. Aqui só se liberta quando a última fecha.
 */
let locks = 0;

export function lockBodyScroll() {
  if (typeof document === 'undefined') return;
  locks += 1;
  document.body.style.overflow = 'hidden';
  // Os gestos de página (abas, puxar para atualizar) ficam parados enquanto há uma folha aberta
  document.body.dataset.scrollLocked = '1';
}

export function unlockBodyScroll() {
  if (typeof document === 'undefined') return;
  locks = Math.max(0, locks - 1);
  if (locks === 0) {
    document.body.style.overflow = '';
    delete document.body.dataset.scrollLocked;
  }
}
