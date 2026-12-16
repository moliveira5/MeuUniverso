-- Gerado a partir de supabase/migrations. Cole inteiro no SQL Editor do Supabase e execute.

-- ===== 0001_base.sql =====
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

-- ===== 0002_links.sql =====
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

-- ===== 0003_mapas_metas.sql =====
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

-- ===== 0004_cadernos.sql =====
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

-- ===== 0005_calendario.sql =====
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

-- ===== 0006_arquivos.sql =====
-- MeuUniverso: arquivos de cada estudo. O arquivo em si fica no Google Drive de quem enviou;
-- aqui ficam só o nome, o tamanho e o endereço para abri-lo.
-- Rode depois de 0001_base.sql. Pode ser executado mais de uma vez.

create table if not exists public.drive_files (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  menu_id    uuid not null references public.menus (id) on delete cascade,
  drive_id   text not null check (char_length(drive_id) between 1 and 200),
  name       text not null check (char_length(name) between 1 and 300),
  mime       text not null default '' check (char_length(mime) <= 200),
  size       bigint not null default 0 check (size >= 0),
  link       text not null check (link ~ '^https://' and char_length(link) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists drive_files_user on public.drive_files (user_id, created_at desc);
create index if not exists drive_files_menu on public.drive_files (menu_id);

alter table public.drive_files enable row level security;
revoke all on public.drive_files from anon;
grant select, insert, update, delete on public.drive_files to authenticated;

drop policy if exists "drive_files: acesso individual" on public.drive_files;
create policy "drive_files: acesso individual" on public.drive_files
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()))
  with check (
    user_id = (select auth.uid())
    and (select public.is_allowed())
    and exists (select 1 from public.menus m where m.id = menu_id)
  );

-- ===== 0007_cronometro.sql =====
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

-- ===== 0008_convites.sql =====
-- MeuUniverso: convites. Quem é administrador e como autorizar pessoas sem mexer na tabela à mão.
-- Rode no Supabase em SQL Editor. Pode ser executado mais de uma vez.
--
-- Depois de rodar, marque a SUA conta como administradora, trocando o e-mail abaixo (em minúsculas)
-- e rodando só esta linha. Não a salve no repositório, que é público:
--   update public.allowed_users set is_admin = true where email = 'seu-email@gmail.com';

alter table public.allowed_users add column if not exists is_admin boolean not null default false;
alter table public.allowed_users add column if not exists created_at timestamptz not null default now();

-- A tabela continua sem nenhuma permissão direta: tudo passa pelas funções abaixo.
revoke all on public.allowed_users from anon, authenticated;

-- Quem está logado é administrador? Usada para mostrar ou esconder a tela de convites.
create or replace function public.is_admin()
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
      and a.is_admin
  );
$$;

-- Lista de pessoas autorizadas. Só administradores.
create or replace function public.list_invites()
returns table (email text, is_admin boolean, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select a.email, a.is_admin, a.created_at
    from public.allowed_users a
    order by a.created_at, a.email;
end;
$$;

-- Autoriza um e-mail. Só administradores. Repetir o mesmo e-mail não faz nada.
create or replace function public.invite_user(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := lower(btrim(coalesce(p_email, '')));
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v) > 254 or v !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  -- O Google deixa só 100 usuários de teste e o banco gratuito é pequeno: limite de pessoas.
  if (select count(*) from public.allowed_users) >= 100
     and not exists (select 1 from public.allowed_users where email = v) then
    raise exception 'limit_reached' using errcode = '54000';
  end if;
  insert into public.allowed_users (email) values (v) on conflict (email) do nothing;
end;
$$;

-- Tira a autorização de um e-mail. Só administradores, e nunca de um administrador.
-- Os dados da pessoa ficam no banco; se ela for autorizada de novo, volta a vê-los.
create or replace function public.revoke_user(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := lower(btrim(coalesce(p_email, '')));
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.allowed_users where email = v and is_admin) then
    raise exception 'cannot_remove_admin' using errcode = '22023';
  end if;
  delete from public.allowed_users where email = v;
end;
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.list_invites() from public, anon;
revoke all on function public.invite_user(text) from public, anon;
revoke all on function public.revoke_user(text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.list_invites() to authenticated;
grant execute on function public.invite_user(text) to authenticated;
grant execute on function public.revoke_user(text) to authenticated;
