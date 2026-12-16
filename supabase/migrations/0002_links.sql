-- MeuUniverso: links salvos em cada estudo.
-- Rode depois de 0001_base.sql. Pode ser executado mais de uma vez.

create table if not exists public.links (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  url        text not null check (url ~* '^https?://' and char_length(url) <= 2000),
  title      text not null check (char_length(title) between 1 and 200),
  note       text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists links_user on public.links (user_id, created_at desc);
create index if not exists links_menu on public.links (menu_id);

alter table public.links enable row level security;
revoke all on public.links from anon;
grant select, insert, update, delete on public.links to authenticated;

-- A consulta a menus respeita as regras de menus: só aceita estudos da própria pessoa.
drop policy if exists "links: acesso individual" on public.links;
create policy "links: acesso individual" on public.links
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.menus m where m.id = menu_id)
  );
