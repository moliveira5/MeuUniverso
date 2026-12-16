-- MeuUniverso: calendário de estudos, compartilhado por todo o universo.
-- Rode depois de 0004_cadernos.sql. Pode ser executado mais de uma vez.

-- menu_id vazio = horário geral, sem estudo. Cada repetição semanal é uma linha própria,
-- unida às outras por series_id: assim cada dia pode ser concluído ou alterado sozinho.
create table if not exists public.study_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id     uuid references public.menus (id) on delete cascade,
  notebook_id uuid references public.notebooks (id) on delete set null,
  series_id   uuid,
  title       text not null default '' check (char_length(title) <= 120),
  note        text not null default '' check (char_length(note) <= 1000),
  day         date not null,
  starts      time not null,
  ends        time not null,
  done        boolean not null default false,
  created_at  timestamptz not null default now(),
  check (ends > starts)
);
create index if not exists study_sessions_user_day on public.study_sessions (user_id, day);
create index if not exists study_sessions_menu on public.study_sessions (menu_id);
create index if not exists study_sessions_notebook on public.study_sessions (notebook_id);

alter table public.study_sessions enable row level security;
revoke all on public.study_sessions from anon;
grant select, insert, update, delete on public.study_sessions to authenticated;

drop policy if exists "study_sessions: acesso individual" on public.study_sessions;
create policy "study_sessions: acesso individual" on public.study_sessions
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and (menu_id is null or exists (select 1 from public.menus m where m.id = menu_id))
    and (notebook_id is null or exists (select 1 from public.notebooks n where n.id = notebook_id))
  );
