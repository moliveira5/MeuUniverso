-- MeuUniverso, etapa 1: acesso restrito e menus.
-- Rode no Supabase em SQL Editor. Pode ser executado mais de uma vez.

-- 1) Quem pode usar o app -------------------------------------------------
create table if not exists public.allowed_users (
  email text primary key check (email = lower(email))
);
alter table public.allowed_users enable row level security;
-- Sem políticas e sem permissões: só é alterada pelo painel do Supabase.
revoke all on public.allowed_users from anon, authenticated;

-- security definer: consulta a lista sem expô-la ao navegador.
create or replace function public.is_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.allowed_users a on a.email = lower(u.email)
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;

-- 2) Menus ----------------------------------------------------------------
create table if not exists public.menus (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  icon        text not null default 'orbit',
  color       text not null default 'ambar',
  position    integer not null default 0,
  tools       jsonb not null default '[]'::jsonb check (jsonb_typeof(tools) = 'array'),
  created_at  timestamptz not null default now()
);
create index if not exists menus_user_position on public.menus (user_id, position);

alter table public.menus enable row level security;
revoke all on public.menus from anon;
grant select, insert, update, delete on public.menus to authenticated;

drop policy if exists "menus: acesso individual" on public.menus;
create policy "menus: acesso individual" on public.menus
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (user_id = (select auth.uid()) and (select public.is_allowed()));
