import * as Linking from 'expo-linking';
import type { EmailOtpType, Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { isSupabaseConfigured, supabase } from '@/config/supabase';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
export type AuthUrlResult = { type: 'recovery' | 'verified' | 'none'; error: string | null };
export type AuthResult = {
  error: string | null;
  user?: User | null;
  session?: Session | null;
};

type AuthContextValue = {
  configured: boolean;
  user: User | null;
  session: Session | null;
  status: AuthStatus;
  isLoading: boolean;
  recoveryPending: boolean;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  resendVerificationEmail: (email: string) => Promise<AuthResult>;
  resetPasswordForEmail: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  refreshSession: () => Promise<AuthResult>;
  handleAuthUrl: (url: string) => Promise<AuthUrlResult>;
  clearRecovery: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function authRedirectUrl() {
  return Linking.createURL('auth/callback');
}

function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.') {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) return 'Your email or password is incorrect.';
  if (normalized.includes('email not confirmed')) return 'Please verify your email before signing in.';
  if (normalized.includes('already registered') || normalized.includes('already been registered'))
    return 'An account with this email already exists.';
  if (normalized.includes('password') && (normalized.includes('weak') || normalized.includes('at least')))
    return 'Choose a stronger password with at least 8 characters.';
  if (normalized.includes('validate email') || normalized.includes('invalid email'))
    return 'Enter a valid email address.';
  if (normalized.includes('rate limit') || normalized.includes('too many'))
    return 'Too many attempts. Please wait a moment and try again.';
  if (normalized.includes('expired') || normalized.includes('invalid token') || normalized.includes('invalid otp'))
    return 'This authentication link has expired or is invalid. Request a new one.';
  if (normalized.includes('network') || normalized.includes('fetch'))
    return 'Could not reach Frelio. Check your connection and try again.';
  return fallback;
}

function validateEmail(email: string) {
  return emailPattern.test(email.trim().toLowerCase());
}

function invalidConfiguration(): AuthResult {
  return { error: 'Authentication is not configured for this build.' };
}

function invalidEmail(): AuthResult {
  return { error: 'Enter a valid email address.' };
}

function parseParams(value: string) {
  const params = new URLSearchParams(value.replace(/^[?#]/, ''));
  return Object.fromEntries(params.entries());
}

function authParams(url: string) {
  const [beforeHash, hash = ''] = url.split('#', 2);
  const query = beforeHash.split('?', 2)[1] ?? '';
  return { ...parseParams(query), ...parseParams(hash) };
}

function isValidCallbackUrl(url: string) {
  const parsed = Linking.parse(url);
  const scheme = parsed.scheme?.toLowerCase();
  const route = [parsed.hostname, parsed.path]
    .filter(Boolean)
    .join('/')
    .replace(/^\/+|\/+$/g, '');
  if (scheme === 'frelio') return route === 'auth/callback';
  if (scheme === 'exp' || scheme === 'exps') return route.endsWith('auth/callback');
  if (scheme === 'http' || scheme === 'https') {
    const expected = Linking.parse(authRedirectUrl());
    return parsed.hostname === expected.hostname && route.endsWith('auth/callback');
  }
  return false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? 'loading' : 'unauthenticated');
  const [recoveryPending, setRecoveryPending] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setSession(null);
        setStatus('unauthenticated');
        return;
      }
      setSession(data.session);
      setStatus(data.session ? 'authenticated' : 'unauthenticated');
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setStatus(nextSession ? 'authenticated' : 'unauthenticated');
      if (event === 'PASSWORD_RECOVERY') setRecoveryPending(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || Platform.OS === 'web') return;
    const refresh = (state: AppStateStatus | null) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    };
    refresh((AppState.currentState as AppStateStatus | null | undefined) ?? null);
    const subscription = AppState.addEventListener('change', refresh);
    return () => subscription.remove();
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) return invalidEmail();
    if (password.length < 8) return { error: 'Choose a stronger password with at least 8 characters.' };
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { emailRedirectTo: authRedirectUrl() },
    });
    if (error) return { error: friendlyError(error) };
    if (data.user?.identities && data.user.identities.length === 0) {
      return { error: 'An account with this email already exists.' };
    }
    return { error: null, user: data.user, session: data.session };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) return invalidEmail();
    if (!password) return { error: 'Enter your password.' };
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) return { error: friendlyError(error) };
    return { error: null, user: data.user, session: data.session };
  }, []);

  const signOut = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const { error } = await supabase.auth.signOut();
    if (error) return { error: friendlyError(error, 'Could not sign out. Please try again.') };
    setRecoveryPending(false);
    return { error: null };
  }, []);

  const resendVerificationEmail = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) return invalidEmail();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalizedEmail,
      options: { emailRedirectTo: authRedirectUrl() },
    });
    return error ? { error: friendlyError(error) } : { error: null };
  }, []);

  const resetPasswordForEmail = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) return invalidEmail();
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: authRedirectUrl(),
    });
    return error ? { error: friendlyError(error) } : { error: null };
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    if (password.length < 8) return { error: 'Choose a stronger password with at least 8 characters.' };
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) return { error: friendlyError(error) };
    setRecoveryPending(false);
    return { error: null, user: data.user, session };
  }, [session]);

  const refreshSession = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const { data, error } = await supabase.auth.getSession();
    if (error) return { error: friendlyError(error) };
    setSession(data.session);
    setStatus(data.session ? 'authenticated' : 'unauthenticated');
    return { error: null, user: data.session?.user, session: data.session };
  }, []);

  const handleAuthUrl = useCallback(async (url: string): Promise<AuthUrlResult> => {
    if (!supabase) return { type: 'none', error: invalidConfiguration().error };
    if (!isValidCallbackUrl(url)) return { type: 'none', error: 'This authentication link is not valid for Frelio.' };
    const params = authParams(url);
    if (params.error) {
      return { type: 'none', error: friendlyError(new Error(params.error_description || params.error)) };
    }
    const recovery = params.type === 'recovery';
    if (params.code) {
      const { error } = await supabase.auth.exchangeCodeForSession(params.code);
      if (error) return { type: 'none', error: friendlyError(error) };
      setRecoveryPending(recovery);
      return { type: recovery ? 'recovery' : 'verified', error: null };
    }
    if (params.access_token && params.refresh_token) {
      const { error } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (error) return { type: 'none', error: friendlyError(error) };
      setRecoveryPending(recovery);
      return { type: recovery ? 'recovery' : 'verified', error: null };
    }
    if (params.token_hash && params.type) {
      const allowedTypes: EmailOtpType[] = ['email', 'recovery', 'invite', 'email_change', 'magiclink', 'signup'];
      if (!allowedTypes.includes(params.type as EmailOtpType)) {
        return { type: 'none', error: 'This authentication link is not valid for Frelio.' };
      }
      const { error } = await supabase.auth.verifyOtp({
        token_hash: params.token_hash,
        type: params.type as EmailOtpType,
      });
      if (error) return { type: 'none', error: friendlyError(error) };
      const isRecovery = params.type === 'recovery';
      setRecoveryPending(isRecovery);
      return { type: isRecovery ? 'recovery' : 'verified', error: null };
    }
    if (recovery && session) {
      setRecoveryPending(true);
      return { type: 'recovery', error: null };
    }
    return { type: 'none', error: 'This authentication link has expired or is incomplete.' };
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      user: session?.user ?? null,
      session,
      status,
      isLoading: status === 'loading',
      recoveryPending,
      signUp,
      signIn,
      signOut,
      resendVerificationEmail,
      resetPasswordForEmail,
      updatePassword,
      refreshSession,
      handleAuthUrl,
      clearRecovery: () => setRecoveryPending(false),
    }),
    [handleAuthUrl, recoveryPending, refreshSession, resendVerificationEmail, resetPasswordForEmail, session, signIn, signOut, signUp, status, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw Error('An auth provider is required.');
  return context;
}
