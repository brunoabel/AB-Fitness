import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { CONSENT_VERSION } from '../../legal/config';
import ConsentCheckboxes from './ConsentCheckboxes';
import { tr } from '../../i18n/tr.js';

const okKey = (uid) => `ab_consent_ok_${uid}`;
const SOCIAL = ['apple', 'google'];

/** Conta criada com a Apple ou o Google, sem o consentimento que o registo por email recolhe. */
export function needsSocialConsentCheck(user) {
  if (!user?.id) return false;
  const providers = user.app_metadata?.providers || [user.app_metadata?.provider];
  if (!providers.some((p) => SOCIAL.includes(p))) return false;
  try {
    return localStorage.getItem(okKey(user.id)) !== '1';
  } catch {
    return true;
  }
}

/**
 * Pede os mesmos consentimentos do registo por email (termos e dados de saúde, RGPD art. 9.º)
 * a quem entrou com a Apple ou o Google pela primeira vez. Sem aceitar, só pode sair.
 */
export default function SocialConsentGate({ user, onSignOut }) {
  const [state, setState] = useState('checking'); // checking | ask | done
  const [consent, setConsent] = useState({ terms: false, health: false });
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    supabase
      .from('user_consents')
      .select('kind')
      .eq('user_id', user.id)
      .eq('kind', 'health_data')
      .limit(1)
      .then(({ data, error: err }) => {
        if (!alive) return;
        if (!err && data?.length) {
          try { localStorage.setItem(okKey(user.id), '1'); } catch {}
          setState('done');
        } else {
          setState('ask');
        }
      });
    return () => {
      alive = false;
    };
  }, [user.id]);

  if (state !== 'ask') return null;

  const accept = async () => {
    setTried(true);
    if (!consent.terms || !consent.health) return;
    setSaving(true);
    setError('');
    const { error: err } = await supabase.rpc('record_my_consents', { p_version: CONSENT_VERSION });
    setSaving(false);
    if (err) {
      setError(tr('system:consent.saveError'));
      return;
    }
    try { localStorage.setItem(okKey(user.id), '1'); } catch {}
    setState('done');
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="consent-gate-title" className="fixed inset-0 z-[120] bg-app text-white flex flex-col safe-top safe-bottom">
      <div className="flex-1 overflow-y-auto px-6 pt-12 max-w-md mx-auto w-full">
        <h1 id="consent-gate-title" className="font-heading text-[28px] leading-[1.1] font-bold tracking-tight">{tr('system:consent.title')}</h1>
        <p className="mt-2 text-body text-zinc-400">{tr('system:consent.text')}</p>
        <div className="mt-6">
          <ConsentCheckboxes value={consent} onChange={setConsent} showErrors={tried} />
        </div>
      </div>
      <div className="px-6 pb-6 pt-3 max-w-md mx-auto w-full flex flex-col gap-2">
        {error && <p role="alert" className="text-[13px] text-rose-400 text-center">{error}</p>}
        <button
          type="button"
          onClick={accept}
          disabled={saving}
          className="w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-[16px] cursor-pointer disabled:opacity-60"
        >
          {saving ? tr('system:consent.saving') : tr('system:consent.accept')}
        </button>
        <button type="button" onClick={onSignOut} className="w-full min-h-[44px] text-[15px] font-medium text-zinc-400 hover:text-white cursor-pointer">
          {tr('system:consent.leave')}
        </button>
      </div>
    </div>
  );
}
