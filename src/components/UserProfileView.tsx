import React from 'react';
import { LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { UserProfile } from '../types';

interface Props { user: UserProfile; onLogout: () => void; }

export const UserProfileView: React.FC<Props> = ({ user, onLogout }) => {
  const providerLabel = user.authProvider === 'magic_link' ? 'Email magic link' : user.authProvider === 'google' ? 'Google OAuth' : user.authProvider === 'guest' ? 'Local demo account' : 'Email and password';
  const roleLabel = user.role || 'user';
  const statusLabel = user.accountStatus || 'active';

  return <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6" aria-labelledby="profile-heading">
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-gradient-to-r from-emerald-700 to-teal-600 px-6 py-8 text-white">
        <div className="flex items-center gap-4">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-16 w-16 rounded-full border-2 border-white/70 bg-white" /> : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15"><UserRound className="h-8 w-8" /></div>}
          <div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">Account profile</p><h1 id="profile-heading" className="text-2xl font-bold">{user.name}</h1><p className="mt-1 text-sm text-emerald-100">{user.email || 'Local demo user'}</p></div>
        </div>
      </div>
      <div className="grid gap-4 p-6 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><Mail className="h-4 w-4" /> Email</div><p className="mt-2 break-all font-semibold text-slate-800">{user.email || 'Not provided'}</p></div>
        <div className="rounded-xl bg-slate-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><ShieldCheck className="h-4 w-4" /> Authentication</div><p className="mt-2 font-semibold text-slate-800">{providerLabel}</p></div>
        <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Role</p><p className="mt-2 font-semibold capitalize text-slate-800">{roleLabel.replace('_', ' ')}</p></div>
        <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account status</p><p className="mt-2 font-semibold capitalize text-emerald-700">{statusLabel}</p></div>
        {user.institutionId && <div className="rounded-xl bg-slate-50 p-4 sm:col-span-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Institution / tenant</p><p className="mt-2 font-mono text-sm text-slate-800">{user.institutionId}</p></div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4"><p className="text-xs text-slate-500">User ID: <span className="font-mono">{user.id}</span></p><button type="button" onClick={onLogout} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500"><LogOut className="h-4 w-4" /> Log out</button></div>
    </div>
  </section>;
};
