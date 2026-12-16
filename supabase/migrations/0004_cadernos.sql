-- MeuUniverso: cadernos e suas páginas.
-- Rode depois de 0001_base.sql. Pode ser executado mais de uma vez.

create table if not exists public.notebooks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now()
);
create index if not exists notebooks_user on public.notebooks (user_id);
create index if not exists notebooks_menu on public.notebooks (menu_id);

-- "content" tem valor padrão porque renomear e reordenar gravam a página sem enviar o texto.
create table if not exists public.note_pages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  notebook_id uuid not null references public.notebooks (id) on delete cascade,
  title       text not null default '' check (char_length(title) <= 200),
  content     jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists note_pages_user on public.note_pages (user_id);
create index if not exists note_pages_notebook on public.note_pages (notebook_id, position);

alter table public.notebooks enable row level security;
alter table public.note_pages enable row level security;
revoke all on public.notebooks, public.note_pages from anon;
grant select, insert, update, delete on public.notebooks, public.note_pages to authenticated;

drop policy if exists "notebooks: acesso individual" on public.notebooks;
create policy "notebooks: acesso individual" on public.notebooks
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.menus m where m.id = menu_id)
  );

drop policy if exists "note_pages: acesso individual" on public.note_pages;
create policy "note_pages: acesso individual" on public.note_pages
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.notebooks n where n.id = notebook_id)
  );
