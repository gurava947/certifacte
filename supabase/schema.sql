-- Run this file in Supabase SQL Editor.
-- Never put a service-role key in the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile" on public.profiles for select to authenticated using (id = auth.uid());

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  verification_token uuid not null unique default gen_random_uuid(),
  certificate_number text not null,
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  title text not null default 'Demo Certificate',
  issued_at timestamptz,
  expires_at timestamptz,
  signature text,
  signature_algorithm text not null default 'HMAC-SHA-256',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.certificates add column if not exists signature text;
alter table public.certificates add column if not exists signature_algorithm text not null default 'HMAC-SHA-256';

create index if not exists certificates_owner_id_idx on public.certificates(owner_id);
create index if not exists certificates_verification_token_idx on public.certificates(verification_token);
create unique index if not exists certificates_owner_number_uidx on public.certificates(owner_id, certificate_number);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  certificate_id uuid references public.certificates(id) on delete set null,
  action text not null check (action in ('created', 'updated', 'published', 'revoked', 'verified')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.certificates enable row level security;
alter table public.audit_logs enable row level security;

-- Owners can manage their own records. Public verification is intentionally
-- implemented through the SECURITY DEFINER function below, not a broad table SELECT policy.
drop policy if exists "owners manage certificates" on public.certificates;
create policy "owners manage certificates" on public.certificates
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "owners read audit logs" on public.audit_logs;
create policy "owners read audit logs" on public.audit_logs
  for select to authenticated
  using (actor_id = auth.uid());

drop policy if exists "owners insert audit logs" on public.audit_logs;
create policy "owners insert audit logs" on public.audit_logs
  for insert to authenticated
  with check (actor_id = auth.uid());

create or replace function public.verify_certificate(token uuid)
returns table (
  certificate_number text,
  status text,
  title text,
  issued_at timestamptz,
  expires_at timestamptz,
  signature text,
  payload jsonb
)
language sql
security definer
set search_path = public
as $$
  select c.certificate_number, c.status, c.title, c.issued_at, c.expires_at, c.signature, c.payload
  from public.certificates c
  where c.verification_token = token
  limit 1;
$$;

revoke all on function public.verify_certificate(uuid) from public;
grant execute on function public.verify_certificate(uuid) to anon, authenticated;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists certificates_touch_updated_at on public.certificates;
create trigger certificates_touch_updated_at
before update on public.certificates
for each row execute procedure public.touch_updated_at();

-- Optional production hardening:
-- 1. Configure Supabase Auth providers and email confirmation.
-- 2. Add CAPTCHA/rate limiting at the edge for verify_certificate.
-- 3. Grant profiles.role='admin' only through a protected server-side operation.
-- 4. Add an Edge Function for admin-only bulk actions; never trust a client role field.
