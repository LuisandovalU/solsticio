import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { AuthUserProfile } from '../types/solsticio';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('tu-proyecto.supabase.co')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'implicit',
      },
    })
  : null;

export function maskEmailAddress(email?: string | null): string {
  if (!email || !email.includes('@')) return 'verificado@google';
  const [local, domain] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}

export function mapSupabaseUserToProfile(user: User): AuthUserProfile {
  const name =
    String(
      user.user_metadata?.full_name ??
        user.user_metadata?.name ??
        user.email?.split('@')[0] ??
        'Invitado'
    ).trim() || 'Invitado';

  const avatarUrl =
    String(user.user_metadata?.avatar_url ?? user.user_metadata?.picture ?? '').trim() ||
    null;

  const email = user.email ?? '';

  return {
    id: user.id,
    name,
    email,
    emailMasked: maskEmailAddress(email),
    avatarUrl,
    isDemo: false,
  };
}
