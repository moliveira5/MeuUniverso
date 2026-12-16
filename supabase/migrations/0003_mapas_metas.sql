-- MeuUniverso: mapas mentais e metas de cada estudo.
-- Rode depois de 0001_base.sql. Pode ser executado mais de uma vez.

create table if not exists public.mind_maps (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mind_maps_user on public.mind_maps (user_id);
create index if not exists mind_maps_menu on public.mind_maps (menu_id);

create table if not exists public.goals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 120),
  unit       text not null default '' check (char_length(unit) <= 30),
  target     integer not null check (target between 1 and 9999),
  done       integer not null default 0,
  due        date,
  created_at timestamptz not null default now(),
  check (done between 0 and target)
);
create index if not exists goals_user on public.goals (user_id);
create index if not exists goals_menu on public.goals (menu_id);

alter table public.mind_maps enable row level security;
alter table public.goals enable row level security;
revoke all on public.mind_maps, public.goals from anon;
grant select, insert, update, delete on public.mind_maps, public.goals to authenticated;

drop policy if exists "mind_maps: acesso individual" on public.mind_maps;
create policy "mind_maps: acesso individual" on public.mind_maps
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.menus m where m.id = menu_id)
  );

drop policy if exists "goals: acesso individual" on public.goals;
create policy "goals: acesso individual" on public.goals
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.menus m where m.id = menu_id)
  );
