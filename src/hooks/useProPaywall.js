import { useContext } from 'react';
import { ProPaywallContext } from '../context/proPaywallContextDef';

/**
 * `openSheet(reason, { preview })`: folha contextual com a prévia real do gatilho.
 * `openExperience({ source, initialScene })`: apresentação cinemática do PRO.
 */
export function useProPaywall() {
  return useContext(ProPaywallContext);
}
