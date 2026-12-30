-- מערכת בקרת הסעות: סכמה, הרשאות ונתוני בסיס.
-- להריץ ב-Supabase: SQL Editor → New query → הדבקה → Run.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  month text not null,
  kind text not null check (kind in ('פנים', 'חוץ')),
  status text not null default 'טיוטה',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month, kind)
);

create table if not exists public.exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  type text not null,
  line text default '',
  delta numeric default 0,
  status text not null default 'ממתין',
  text text default '',
  kind text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reports_user_month_idx on public.reports (user_id, month);
create index if not exists exceptions_user_date_idx on public.exceptions (user_id, date);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists reports_updated_at on public.reports;
create trigger reports_updated_at before update on public.reports
for each row execute procedure public.set_updated_at();

drop trigger if exists exceptions_updated_at on public.exceptions;
create trigger exceptions_updated_at before update on public.exceptions
for each row execute procedure public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.exceptions enable row level security;

drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "reports_own" on public.reports;
create policy "reports_own" on public.reports
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "exceptions_own" on public.exceptions;
create policy "exceptions_own" on public.exceptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.reports to authenticated;
grant select, insert, update, delete on public.exceptions to authenticated;
