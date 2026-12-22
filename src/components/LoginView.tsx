import React, { useState } from 'react';
import { UserProfile } from '../types';
import { defaultUser } from '../utils/defaultData';
import { ShieldCheck, Lock, ArrowRight, KeyRound, Landmark } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface LoginViewProps {
  onLogin: (user: UserProfile) => void;
}

type AuthMode = 'login' | 'register' | 'magic' | 'reset';

function localUser(email: string, name?: string, provider: UserProfile['authProvider'] = 'email'): UserProfile {
  return {
    id: `usr-${email.replace(/[^a-zA-Z0-9]/g, '_')}`,
    name: name?.trim() || email.split('@')[0],
    email: email.trim().toLowerCase(),
    avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || email)}`,
    authProvider: provider,
    role: 'user',
    accountStatus: 'active'
  };
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Authentication failed.', error: true });
    } finally {
      setIsBusy(false);
    }
  };

  const handleGoogleLogin = () =>
    run(async () => {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
        if (error) {
          if (/provider is not enabled/i.test(error.message)) {
            throw new Error('Google sign-in is not enabled on this project yet. Enable it in Supabase → Authentication → Sign In / Providers → Google, or sign in with email/password or a magic link below.');
          }
          throw error;
        }
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
      onLogin(localUser(defaultUser.email, defaultUser.name, 'google'));
    });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return setMessage({ text: 'Enter a valid email address.', error: true });

    if (mode === 'reset') {
      return void run(async () => {
        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, { redirectTo: `${window.location.origin}/reset-password` });
          if (error) throw error;
        }
        setMessage({ text: 'If an account exists, a password-reset link has been sent.' });
      });
    }

    if (mode === 'magic') {
      return void run(async () => {
        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase.auth.signInWithOtp({ email: normalizedEmail, options: { emailRedirectTo: window.location.origin } });
          if (error) throw error;
        }
        setMessage({
          text: isSupabaseConfigured ? 'Check your email for the secure sign-in link.' : 'Magic-link demo sent. Use local demo mode to continue.'
        });
      });
    }

    if (!password || password.length < 8) {
      setMessage({ text: 'Password must contain at least 8 characters.', error: true });
      return;
    }

    void run(async () => {
      if (isSupabaseConfigured && supabase) {
        const result =
          mode === 'register'
            ? await supabase.auth.signUp({ email: normalizedEmail, password, options: { data: { full_name: name.trim() || normalizedEmail.split('@')[0] } } })
            : await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (result.error) throw result.error;
        if (mode === 'register' && !result.data.session) {
          setMessage({ text: 'Registration successful. Check your email to verify before signing in.' });
        }
        return;
      }
      onLogin(localUser(normalizedEmail, name, 'email'));
    });
  };

  const title =
    mode === 'register' ? 'Create your account' : mode === 'reset' ? 'Reset password' : mode === 'magic' ? 'Magic link sign in' : 'Sign in';

  return (
    <div id="app-root" className="gov-portal min-h-screen flex flex-col">
      <header className="gov-portal-header">
        <div className="gov-tricolor-bar" aria-hidden="true">
          <span /><span /><span />
        </div>
        <div className="max-w-lg mx-auto px-4 py-5 text-center">
          <Landmark className="w-9 h-9 text-white mx-auto mb-2" />
          <h1 className="text-lg font-bold text-white">Certificate Issuance Workspace</h1>
        </div>
      </header>
      <main className="management-ui flex-1 flex items-center justify-center p-4 gov-page-shell">
        <div className="w-full max-w-md gov-section gov-section--meta">
          <div className="gov-section__head justify-center flex-col !items-center text-center">
            <ShieldCheck className="h-8 w-8" />
            <h3>{title}</h3>
            <p>Secure access to the certificate workspace</p>
          </div>
          <div className="gov-section__body space-y-4">
            {mode !== 'reset' && mode !== 'magic' && (
              <button type="button" disabled={isBusy} onClick={handleGoogleLogin} className="gov-btn gov-btn--secondary w-full !py-2.5">
                <span className="font-bold text-blue-700">G</span>
                {isBusy ? 'Working…' : 'Continue with Google'}
                <ArrowRight className="w-4 h-4 opacity-50" />
              </button>
            )}
            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && <input aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="gov-input w-full" />}
              <input aria-label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="gov-input w-full" />
              {(mode === 'login' || mode === 'register') && (
                <input aria-label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (8+ characters)" className="gov-input w-full" />
              )}
              <button type="submit" disabled={isBusy} className="gov-btn gov-btn--primary w-full !py-2.5">
                {isBusy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'magic' ? 'Send magic link' : 'Sign in'}
              </button>
            </form>
            {message && <p className={`text-xs ${message.error ? 'text-red-700' : 'text-[var(--accent-application)]'}`}>{message.text}</p>}
            <div className="flex flex-wrap justify-center gap-3 text-xs text-[var(--gov-muted)]">
              <button type="button" className="underline" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
                {mode === 'login' ? 'Create account' : 'Back to sign in'}
              </button>
              <button type="button" className="underline" onClick={() => setMode(mode === 'magic' ? 'login' : 'magic')}>
                {mode === 'magic' ? 'Password sign in' : 'Magic link'}
              </button>
              <button type="button" className="underline" onClick={() => setMode(mode === 'reset' ? 'login' : 'reset')}>
                {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
              </button>
            </div>
            {!isSupabaseConfigured && (
              <button type="button" disabled={isBusy} onClick={() => onLogin(localUser(defaultUser.email, defaultUser.name, 'guest'))} className="gov-btn gov-btn--secondary w-full gov-inset-card">
                <KeyRound className="w-3.5 h-3.5" /> Continue in local demo mode
              </button>
            )}
            <p className="text-[11px] text-center text-[var(--gov-muted)] flex items-center justify-center gap-1">
              <Lock className="w-3 h-3" /> Session-protected workspace
            </p>
          </div>
        </div>
      </main>
      <footer className="gov-footer">Certificate Management System — Demo · Not affiliated with any government department</footer>
    </div>
  );
};