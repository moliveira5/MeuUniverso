-- MeuUniverso: tempo estudado, medido pelo cronômetro.
-- Rode depois de 0001_base.sql. Pode ser executado mais de uma vez.

create table if not exists public.study_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  day        date not null,
  seconds    integer not null check (seconds between 1 and 86400),
  started_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists study_logs_user_day on public.study_logs (user_id, day desc);
create index if not exists study_logs_menu on public.study_logs (menu_id);

alter table public.study_logs enable row level security;
revoke all on public.study_logs from anon;
grant select, insert, update, delete on public.study_logs to authenticated;

drop policy if exists "study_logs: acesso individual" on public.study_logs;
create policy "study_logs: acesso individual" on public.study_logs
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.menus m where m.id = menu_id)
  );
