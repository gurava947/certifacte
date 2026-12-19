import React, { useState } from 'react';
import { UserProfile } from '../types';
import { defaultUser } from '../utils/defaultData';
import { ShieldCheck, Lock, ArrowRight, Mail, KeyRound } from 'lucide-react';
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

  const handleGoogleLogin = () => run(async () => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
      if (error) throw error;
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
        setMessage({ text: isSupabaseConfigured ? 'Check your email for the secure, one-time sign-in link.' : 'Magic-link demo sent. Use Demo access to continue locally.' });
      });
    }

    if (!password || password.length < 8) {
      setMessage({ text: 'Password must contain at least 8 characters.', error: true });
      return;
    }

    void run(async () => {
      if (isSupabaseConfigured && supabase) {
        const result = mode === 'register'
          ? await supabase.auth.signUp({ email: normalizedEmail, password, options: { data: { full_name: name.trim() || normalizedEmail.split('@')[0] } } })
          : await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (result.error) throw result.error;
        if (mode === 'register' && !result.data.session) {
          setMessage({ text: 'Registration successful. Check your email to verify the account before signing in.' });
        }
        return;
      }
      onLogin(localUser(normalizedEmail, name, 'email'));
    });
  };

  const title = mode === 'register' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : mode === 'magic' ? 'Sign in with a magic link' : 'Sign in to Certificate Portal';

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="w-full max-w-md relative z-10">
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-xl p-6 sm:p-8 text-center space-y-6">
          <div className="space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 p-0.5 mx-auto shadow-lg shadow-emerald-900/30 flex items-center justify-center">
              <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center"><ShieldCheck className="w-8 h-8 text-emerald-400" /></div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase tracking-wider">Independent Demo Project</div>
              <h1 className="text-xl font-bold text-white mt-1">{title}</h1>
              <p className="text-xs text-slate-400 mt-1">Secure authentication for the certificate workspace</p>
            </div>
          </div>

          {mode !== 'reset' && mode !== 'magic' && (
            <button type="button" disabled={isBusy} onClick={handleGoogleLogin} className="w-full py-3 px-4 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl shadow-md flex items-center justify-center gap-3 transition-all disabled:opacity-50">
              <span className="font-bold text-blue-600">G</span><span>{isBusy ? 'Working…' : 'Continue with Google'}</span><ArrowRight className="w-4 h-4 text-slate-400" />
            </button>
          )}

          <div className="flex items-center gap-3 text-[10px] text-slate-500"><span className="h-px bg-slate-700 flex-1" />OR<span className="h-px bg-slate-700 flex-1" /></div>

          <form onSubmit={handleSubmit} className="space-y-3 text-left">
            {mode === 'register' && <input aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="w-full px-3 py-2.5 text-sm bg-slate-900/80 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 outline-none" />}
            <input aria-label="Email address" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full px-3 py-2.5 text-sm bg-slate-900/80 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 outline-none" />
            {(mode === 'login' || mode === 'register') && <input aria-label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (8+ characters)" className="w-full px-3 py-2.5 text-sm bg-slate-900/80 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 outline-none" />}
            <button type="submit" disabled={isBusy} className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50">{isBusy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'magic' ? 'Send magic link' : 'Sign in'}</button>
          </form>

          {message && <p role="status" className={`text-xs leading-5 ${message.error ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>}

          <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-slate-400">
            <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')} className="hover:text-white">{mode === 'login' ? 'Create account' : 'Back to sign in'}</button>
            <button type="button" onClick={() => setMode(mode === 'magic' ? 'login' : 'magic')} className="hover:text-white">{mode === 'magic' ? 'Password sign in' : 'Use magic link'}</button>
            <button type="button" onClick={() => setMode(mode === 'reset' ? 'login' : 'reset')} className="hover:text-white">{mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}</button>
          </div>

          <button type="button" disabled={isBusy} onClick={() => onLogin(localUser(defaultUser.email, defaultUser.name, 'guest'))} className="w-full py-2.5 border border-amber-500/40 text-amber-200 hover:bg-amber-500/10 text-xs font-semibold rounded-lg transition-colors"><KeyRound className="w-3.5 h-3.5 inline mr-1.5" />Continue in local demo mode</button>
          <div className="pt-4 border-t border-slate-700/60 text-[11px] text-slate-400"><div className="flex items-center justify-center gap-1 text-slate-300"><Lock className="w-3 h-3 text-emerald-400" />Session-protected certificate workspace</div><p className="text-[10px] text-slate-500 leading-relaxed mt-1">Production authentication requires configured Supabase Auth, verified email, and server-side policies.</p></div>
        </div>
      </div>
    </div>
  );
};
