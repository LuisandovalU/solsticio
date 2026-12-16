import { useEffect } from 'react';
import { toast } from 'sonner';
import { isSupabaseConfigured, mapSupabaseUserToProfile, supabase } from '../../lib/supabase';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import {
  cleanAuthUrl,
  clearPendingAuthIntent,
  extractAuthErrorFromUrl,
  formatAuthErrorMessage,
  readPendingAuthIntent,
} from './authRedirect';

/**
 * Owns the Supabase Auth lifecycle: initial session, OAuth/magic-link callback,
 * hash error reporting, URL cleanup and post-login modal intent (`crear` / `regalo`).
 */
export function useAuthSession() {
  const setAuthUser = useSolsticioStore((s) => s.setAuthUser);
  const authUser = useSolsticioStore((s) => s.authUser);
  const setCreateTreeOpen = useSolsticioStore((s) => s.setCreateTreeOpen);
  const setLeaveGiftOpen = useSolsticioStore((s) => s.setLeaveGiftOpen);

  useEffect(() => {
    const urlError = extractAuthErrorFromUrl();
    if (urlError) {
      toast.error('No se pudo iniciar sesión', {
        description: formatAuthErrorMessage(urlError.code, urlError.description),
      });
      cleanAuthUrl();
    }

    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;
    let active = true;

    void client.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (!active) return;
        if (error) {
          toast.error('No se pudo recuperar tu sesión', {
            description: formatAuthErrorMessage(error.name, error.message),
          });
        }
        setAuthUser(session?.user ? mapSupabaseUserToProfile(session.user) : null);
        if (session) cleanAuthUrl();
      })
      .catch(() => {
        if (active) setAuthUser(null);
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setAuthUser(session?.user ? mapSupabaseUserToProfile(session.user) : null);
      if (session) cleanAuthUrl();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [setAuthUser]);

  useEffect(() => {
    if (!authUser) return;
    const intent = readPendingAuthIntent();
    if (!intent) return;
    clearPendingAuthIntent();
    if (intent === 'create') setCreateTreeOpen(true);
    if (intent === 'gift') setLeaveGiftOpen(true);
  }, [authUser, setCreateTreeOpen, setLeaveGiftOpen]);
}
