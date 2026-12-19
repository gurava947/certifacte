import React from 'react';
import { LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { UserProfile } from '../types';

interface Props {
  user: UserProfile;
  onLogout: () => void;
}

export const UserProfileView: React.FC<Props> = ({ user, onLogout }) => {
  const providerLabel =
    user.authProvider === 'magic_link'
      ? 'Email magic link'
      : user.authProvider === 'google'
        ? 'Google OAuth'
        : user.authProvider === 'guest'
          ? 'Local demo account'
          : 'Email and password';
  const roleLabel = user.role || 'user';
  const statusLabel = user.accountStatus || 'active';

  return (
    <section className="management-ui gov-page-shell max-w-3xl" aria-labelledby="profile-heading">
      <div className="gov-section gov-section--meta overflow-hidden">
        <div className="gov-section__head bg-[var(--gov-navy)] !border-b-0">
          <div className="flex items-center gap-4 w-full">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="h-14 w-14 rounded-full border-2 border-white/70 bg-white" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                <UserRound className="h-7 w-7 text-white" />
              </div>
            )}
            <div className="text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Account profile</p>
              <h1 id="profile-heading" className="text-xl font-bold">
                {user.name}
              </h1>
              <p className="mt-0.5 text-sm text-white/85">{user.email || 'Local demo user'}</p>
            </div>
          </div>
        </div>
        <div className="gov-section__body grid gap-4 sm:grid-cols-2">
          <div className="gov-inset-card !border-l-[var(--accent-meta)] !bg-[#f8fafc]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--gov-muted)]">
              <Mail className="h-4 w-4" /> Email
            </div>
            <p className="mt-2 break-all font-semibold">{user.email || 'Not provided'}</p>
          </div>
          <div className="gov-inset-card !border-l-[var(--accent-verify)] !bg-[#f8fafc]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[var(--gov-muted)]">
              <ShieldCheck className="h-4 w-4" /> Authentication
            </div>
            <p className="mt-2 font-semibold">{providerLabel}</p>
          </div>
          <div className="gov-inset-card !border-l-[var(--accent-applicant)] !bg-[#f8fafc]">
            <p className="text-xs font-semibold uppercase text-[var(--gov-muted)]">Role</p>
            <p className="mt-2 font-semibold capitalize">{roleLabel.replace('_', ' ')}</p>
          </div>
          <div className="gov-inset-card !border-l-[var(--accent-application)] !bg-[#f8fafc]">
            <p className="text-xs font-semibold uppercase text-[var(--gov-muted)]">Account status</p>
            <p className="mt-2 font-semibold capitalize text-[var(--accent-application)]">{statusLabel}</p>
          </div>
          {user.institutionId && (
            <div className="gov-inset-card sm:col-span-2 !border-l-[var(--accent-meta)] !bg-[#f8fafc]">
              <p className="text-xs font-semibold uppercase text-[var(--gov-muted)]">Institution / tenant</p>
              <p className="mt-2 font-mono text-sm">{user.institutionId}</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--gov-border)] px-4 py-3 bg-[#f8fafc]">
          <p className="text-xs text-[var(--gov-muted)]">
            User ID: <span className="font-mono">{user.id}</span>
          </p>
          <button type="button" onClick={onLogout} className="gov-btn gov-btn--navy">
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      </div>
    </section>
  );
};