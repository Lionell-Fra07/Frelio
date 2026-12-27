import * as Linking from 'expo-linking';
import type { EmailOtpType, Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { isSupabaseConfigured, supabase } from '@/config/supabase';
import { authParams, nextAuthCallback, traceAuthFields } from './auth-callback';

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
  incomingUrl: string | null | undefined;
  signUp: (email: string, password: string, name?: string) => Promise<AuthResult>;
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
  const destination = Linking.createURL('auth/callback');
  return /^(?:exps?|https?):\/\//.test(destination) ? destination : 'frelio://auth/callback';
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

function registrationError(error: { status?: number; code?: string; message: string }) {
  // The beta Auth hook currently returns code "unknown". Do not treat every
  // 403 as a missing invitation or display raw Auth or SMTP diagnostics.
  if (error.status === 403 && error.message === 'Registration is restricted to invited beta accounts.') {
    return 'This beta is invitation only. Use the exact email address on your invitation or contact support.';
  }
  if (error.status === 429) return 'Too many attempts. Wait a few minutes before requesting another email.';
  if (error.code === 'signup_disabled') return 'Registration is paused. Contact support for access.';
  if (error.status && error.status >= 500) {
    return 'Registration is temporarily unavailable. Check your inbox before trying again.';
  }
  return friendlyError(error, 'Could not complete registration. Check your details or contact support.');
}

function validateEmail(email: string) {
  return emailPattern.test(email.trim().toLowerCase());
}

function safeAuthCall<A extends unknown[]>(action: (...args: A) => Promise<AuthResult>) {
  return async (...args: A): Promise<AuthResult> => {
    try { return await action(...args); }
    catch { return { error: 'Could not complete authentication. Check your connection and device storage, then retry.' }; }
  };
}

function invalidConfiguration(): AuthResult {
  return { error: 'Authentication is not configured for this build.' };
}

function invalidEmail(): AuthResult {
  return { error: 'Enter a valid email address.' };
}

export function isValidCallbackUrl(url: string) {
  const base = url.split(/[?#]/, 1)[0];
  return base === authRedirectUrl();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>(isSupabaseConfigured ? 'loading' : 'unauthenticated');
  const [recoveryPending, setRecoveryPending] = useState(false);
  const sessionRevision = useRef(0);
  const applySession = useCallback((next: Session | null) => {
    sessionRevision.current++;
    setSession(next);
    setStatus(next ? 'authenticated' : 'unauthenticated');
    if (!next) setRecoveryPending(false);
  }, []);

  // Listen above the navigator. The callback screen may not exist at launch or resume.
  const linkingUrl = Linking.useLinkingURL();
  const live = useMemo(() => nextAuthCallback([linkingUrl], null, false), [linkingUrl]);
  const [event, setEvent] = useState<{ candidate: typeof live; observed: typeof live }>();
  // A later hook update must not be masked by an older runtime event.
  const runtime = event?.observed === live ? event.candidate : null;
  const receiveUrl = useEffectEvent((url: string) => {
    traceAuthFields('runtime', url);
    const candidate = nextAuthCallback([url], null, false);
    if (__DEV__) console.info('[Frelio auth] runtime', candidate ? 'candidate' : 'no-complete-payload');
    if (candidate) setEvent({ candidate, observed: live });
  });
  // Router's native URL event can arrive without Expo's onURLReceived notification.
  // Keep this subscription independent of the one-time initial URL lookup.
  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => receiveUrl(url));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (linkingUrl) traceAuthFields('linking', linkingUrl);
  }, [linkingUrl]);
  const [initial, setInitial] = useState<ReturnType<typeof nextAuthCallback>>();
  const [consumedKey, setConsumedKey] = useState<string | null>(null);
  // Use the native destination in the same render as any mirrored Router params.
  const source = runtime ?? live ?? initial;
  const incomingUrl = source === undefined ? undefined : source && source.key !== consumedKey ? source.url : null;
  useEffect(() => {
    if (runtime || live || initial !== undefined) return;
    let active = true;
    void Linking.getInitialURL().catch(() => null).then(url => {
      if (active) setInitial(nextAuthCallback([url], null, false));
    });
    return () => { active = false; };
  }, [initial, live, runtime]);
  useEffect(() => {
    if (__DEV__ && source !== undefined) {
      console.info('[Frelio auth] link', runtime ? 'runtime' : live ? 'linking' : 'initial', source?.kind ?? 'none',
        'callback', !!source && isValidCallbackUrl(source.url));
      if (source && source.key === consumedKey) console.info('[Frelio auth] selection already-consumed');
    }
  }, [consumedKey, live, runtime, source]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const revision = sessionRevision.current;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (active && sessionRevision.current === revision) applySession(error ? null : data.session);
    }).catch(() => {
      if (active && sessionRevision.current === revision) applySession(null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active || (event === 'INITIAL_SESSION' && sessionRevision.current !== revision)) return;
      applySession(nextSession);
      if (event === 'PASSWORD_RECOVERY') setRecoveryPending(true);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [applySession]);

  useEffect(() => {
    const client = supabase;
    if (!client || Platform.OS === 'web') return;
    const refresh = (state: AppStateStatus | null) => {
      if (state === 'active') {
        if (__DEV__) console.info('[Frelio auth] app active');
        void Promise.resolve(client.auth.startAutoRefresh()).catch(() => {});
      } else void Promise.resolve(client.auth.stopAutoRefresh()).catch(() => {});
    };
    refresh((AppState.currentState as AppStateStatus | null | undefined) ?? null);
    const subscription = AppState.addEventListener('change', refresh);
    return () => subscription.remove();
  }, []);

  const signUp = useCallback(async (email: string, password: string, name = ''): Promise<AuthResult> => {
    if (!supabase) return invalidConfiguration();
    const normalizedEmail = email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) return invalidEmail();
    if (password.length < 8) return { error: 'Choose a stronger password with at least 8 characters.' };
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { emailRedirectTo: authRedirectUrl(), data: { full_name: name.trim() } },
    });
    if (error) return { error: registrationError(error) };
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
    const revision = sessionRevision.current;
    const result = await supabase.auth.getSession().catch(() => null);
    if (!result) return {error:'Could not restore your session. Unlock the device and try again.'};
    const { data, error } = result;
    if (error) return { error: friendlyError(error) };
    if (sessionRevision.current === revision) applySession(data.session);
    return { error: null, user: data.session?.user, session: data.session };
  }, [applySession]);

  const handleAuthUrl = useCallback(async (url: string): Promise<AuthUrlResult> => {
    setInitial(null);
    const key = nextAuthCallback([url], null, false)?.key ?? null;
    setConsumedKey(key);
    if (!supabase) return { type: 'none', error: invalidConfiguration().error };
    if (!isValidCallbackUrl(url)) return { type: 'none', error: 'This authentication link is not valid for Frelio.' };
    const params = authParams(url);
    if (params.error || params.error_code || params.error_description) {
      return { type: 'none', error: friendlyError(new Error(params.error_description || params.error_code || params.error)) };
    }
    // Router can remount this screen with the same confirmation credentials.
    if (key && key === consumedKey) {
      if (session) return { type: 'verified', error: null };
      return { type: 'none', error: 'This link was already opened. Sign in or request a new link.' };
    }
    // The beta email template delivers only signup proofs to this fixed origin.
    // Never accept session tokens, arbitrary OTP types or a query-string proof.
    const webSignup = Platform.OS === 'web' &&
      /^https:\/\/frelio-beta-951e\.netlify\.app\/auth\/callback#token_hash=[A-Za-z0-9_-]{32,256}&type=signup$/.test(url);
    if (!__DEV__ && /^(frelio:|https:)/.test(authRedirectUrl()) && !params.code && !webSignup) {
      return { type:'none', error:'Request a new email and open it on this device.' };
    }
    let recovery = params.type === 'recovery';
    try {
      let result;
      if (params.code) {
        if (__DEV__) console.info('[Frelio auth] exchange start');
        result = await supabase.auth.exchangeCodeForSession(params.code);
        recovery ||= 'redirectType' in result.data && result.data.redirectType === 'recovery';
      } else if (params.access_token && params.refresh_token) {
        if (__DEV__) console.info('[Frelio auth] exchange start');
        result = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
      } else if (webSignup && params.token_hash) {
        const current = await supabase.auth.getSession();
        if (current.error || current.data.session) {
          return { type: 'none', error: 'Sign out before opening a new account confirmation link.' };
        }
        result = await supabase.auth.verifyOtp({ token_hash: params.token_hash, type: 'signup' });
      } else if (params.token_hash && params.type) {
        const allowedTypes: EmailOtpType[] = ['email', 'recovery', 'invite', 'email_change', 'magiclink', 'signup'];
        if (!allowedTypes.includes(params.type as EmailOtpType)) {
          return { type: 'none', error: 'This authentication link is not valid for Frelio.' };
        }
        if (__DEV__) console.info('[Frelio auth] exchange start');
        result = await supabase.auth.verifyOtp({
          token_hash: params.token_hash,
          type: params.type as EmailOtpType,
        });
      } else {
        return { type: 'none', error: 'This authentication link has expired or is incomplete.' };
      }
      if (result.error) throw result.error;
      if (!result.data.session?.user?.id) {
        if (__DEV__) console.info('[Frelio auth] exchange no-session');
        return { type: 'none', error: 'No session was created. Request a new link or sign in to continue.' };
      }
      applySession(result.data.session);
      if (recovery) setRecoveryPending(true);
      return { type: recovery ? 'recovery' : 'verified', error: null };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'pkce_code_verifier_not_found') {
        return { type: 'none', error: 'This link needs the app or browser where you requested it.' };
      }
      return { type: 'none', error: friendlyError(error, 'This link could not sign you in.') };
    }
  }, [applySession, consumedKey, session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      user: session?.user ?? null,
      session,
      status,
      isLoading: status === 'loading',
      recoveryPending,
      incomingUrl,
      signUp: safeAuthCall(signUp),
      signIn: safeAuthCall(signIn),
      signOut: safeAuthCall(signOut),
      resendVerificationEmail: safeAuthCall(resendVerificationEmail),
      resetPasswordForEmail: safeAuthCall(resetPasswordForEmail),
      updatePassword: safeAuthCall(updatePassword),
      refreshSession,
      handleAuthUrl,
      clearRecovery: () => setRecoveryPending(false),
    }),
    [handleAuthUrl, incomingUrl, recoveryPending, refreshSession, resendVerificationEmail, resetPasswordForEmail, session, signIn, signOut, signUp, status, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw Error('An auth provider is required.');
  return context;
}
