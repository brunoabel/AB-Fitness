import { createContext } from 'react';

/** Abre a folha PRO contextual ou a apresentação cinemática a partir de qualquer ecrã. */
export const ProPaywallContext = createContext({
  openSheet: () => {},
  openExperience: () => {},
  close: () => {}
});
