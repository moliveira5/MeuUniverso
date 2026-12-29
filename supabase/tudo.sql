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

-- ===== 0009_noticias.sql =====
-- MeuUniverso: notícias. Assuntos de interesse, resumo diário e notícias salvas.
-- Rode depois de 0001_base.sql. Pode ser executado mais de uma vez.
-- O resumo é gerado pela função "noticias" (supabase/functions/noticias), que grava com o login de quem pediu.

-- Assuntos de interesse: uma linha por conta.
create table if not exists public.news_settings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  topics     text[] not null default '{}' check (cardinality(topics) <= 20),
  updated_at timestamptz not null default now()
);

-- Resumo do dia: uma linha por conta e dia. Atualizar no mesmo dia troca o conteúdo.
create table if not exists public.news_digests (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,
  items      jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 60),
  topics     text[] not null default '{}',
  model      text check (char_length(model) <= 80),
  attempts   integer not null default 1 check (attempts between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);
create index if not exists news_digests_user_day on public.news_digests (user_id, day desc);

-- Notícias que a pessoa escolheu guardar.
create table if not exists public.news_saved (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 300),
  summary    text not null default '' check (char_length(summary) <= 2000),
  source     text not null default '' check (char_length(source) <= 120),
  url        text check (url is null or (url ~* '^https?://' and char_length(url) <= 2000)),
  topic      text not null default '' check (char_length(topic) <= 80),
  day        date not null,
  created_at timestamptz not null default now(),
  unique (user_id, title, day)
);
create index if not exists news_saved_user on public.news_saved (user_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['news_settings', 'news_digests', 'news_saved'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%s: acesso individual" on public.%I', t, t);
    execute format(
      'create policy "%s: acesso individual" on public.%I for all to authenticated
         using (user_id = (select auth.uid()) and (select public.is_allowed()))
         with check (user_id = (select auth.uid()) and (select public.is_allowed()))', t, t);
  end loop;
end $$;

-- ===== 0010_noticias_limite.sql =====
-- MeuUniverso: protege o limite diário de atualizações das notícias.
-- Rode depois de 0009_noticias.sql. Pode ser executado mais de uma vez.
--
-- Antes, a própria conta podia apagar o resumo do dia ou zerar o contador de tentativas e
-- gastar sem limite a cota gratuita do Gemini. Agora:
--  1) o navegador só LÊ os resumos (news_digests);
--  2) quem grava é a função save_news_digest, que valida o conteúdo;
--  3) o limite diário fica em news_usage, tabela que o navegador não enxerga,
--     e é contado por news_claim() com a data do servidor, não a do aparelho.

-- 1) Resumos: só leitura para o navegador.
alter table public.news_digests drop constraint if exists news_digests_topics_max;
alter table public.news_digests add constraint news_digests_topics_max check (cardinality(topics) <= 20);

drop policy if exists "news_digests: acesso individual" on public.news_digests;
drop policy if exists "news_digests: leitura propria" on public.news_digests;
create policy "news_digests: leitura propria" on public.news_digests
  for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_allowed()));
revoke insert, update, delete, truncate, references, trigger on public.news_digests from authenticated;

-- 2) Contador diário, invisível ao navegador.
create table if not exists public.news_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  calls   integer not null default 0 check (calls >= 0),
  primary key (user_id, day)
);
alter table public.news_usage enable row level security;
revoke all on public.news_usage from anon, authenticated;
-- Sem políticas e sem permissões: só as funções abaixo mexem nela.

-- Reserva uma atualização do dia. Falha quando o limite (8 por dia) já foi usado.
create or replace function public.news_claim()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  used integer;
begin
  if uid is null or not public.is_allowed() then
    raise exception 'sem acesso';
  end if;
  delete from public.news_usage where user_id = uid and day < current_date - 30;
  insert into public.news_usage as u (user_id, day, calls) values (uid, current_date, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1 where u.calls < 8
  returning u.calls into used;
  if used is null then
    raise exception 'limite diario de atualizacoes atingido';
  end if;
  return used;
end;
$$;

-- 3) Grava o resumo do dia, depois de conferir o conteúdo.
create or replace function public.save_news_digest(p_day date, p_items jsonb, p_topics text[], p_model text)
returns public.news_digests
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  saved public.news_digests;
begin
  if uid is null or not public.is_allowed() then
    raise exception 'sem acesso';
  end if;
  if p_day < current_date - 1 or p_day > current_date + 1 then
    raise exception 'dia invalido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60
     or length(p_items::text) > 200000 then
    raise exception 'itens invalidos';
  end if;
  -- Todo link precisa ser https; qualquer outro esquema (javascript:, data:...) é recusado.
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or (e ->> 'url' is not null and e ->> 'url' !~ '^https://')
  ) then
    raise exception 'link invalido';
  end if;
  insert into public.news_digests as d (user_id, day, items, topics, model, attempts, updated_at)
  values (uid, p_day, p_items, coalesce(p_topics, '{}'), left(p_model, 80), 1, now())
  on conflict (user_id, day) do update
    set items = excluded.items, topics = excluded.topics, model = excluded.model,
        attempts = least(d.attempts + 1, 20), updated_at = now()
  returning d.* into saved;
  return saved;
end;
$$;

revoke all on function public.news_claim() from public, anon;
revoke all on function public.save_news_digest(date, jsonb, text[], text) from public, anon;
grant execute on function public.news_claim() to authenticated;
grant execute on function public.save_news_digest(date, jsonb, text[], text) to authenticated;

-- ===== 0011_limites.sql =====
-- MeuUniverso: limites de uso por conta, para uma conta só não encher o banco gratuito (500 MB).
-- Rode depois de 0010_noticias_limite.sql. Pode ser executado mais de uma vez.

-- 1) Tamanho de cada registro ----------------------------------------------
alter table public.mind_maps drop constraint if exists mind_maps_tamanho;
alter table public.mind_maps add constraint mind_maps_tamanho check (octet_length(data::text) <= 4000000);
alter table public.note_pages drop constraint if exists note_pages_tamanho;
alter table public.note_pages add constraint note_pages_tamanho check (octet_length(content::text) <= 4000000);
alter table public.menus drop constraint if exists menus_tamanho;
alter table public.menus add constraint menus_tamanho
  check (char_length(icon) <= 40 and char_length(color) <= 40 and octet_length(tools::text) <= 20000);
alter table public.news_settings drop constraint if exists news_settings_tamanho;
alter table public.news_settings add constraint news_settings_tamanho check (octet_length(topics::text) <= 8000);

-- 2) Quantidade de registros por conta --------------------------------------
-- Confere uma vez por comando, depois da gravação: um envio em lote também conta.
create or replace function public.check_row_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  total bigint;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into total using auth.uid();
  if total > tg_argv[0]::bigint then
    raise exception 'limite de registros atingido' using errcode = '54000';
  end if;
  return null;
end;
$$;

-- 3) Espaço total de mapas e páginas por conta: 100 MB -----------------------
create or replace function public.check_space_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select coalesce(sum(pg_column_size(m.data)), 0) from public.mind_maps m where m.user_id = auth.uid())
   + (select coalesce(sum(pg_column_size(p.content)), 0) from public.note_pages p where p.user_id = auth.uid())
   > 100000000 then
    raise exception 'limite de espaco atingido' using errcode = '54000';
  end if;
  return null;
end;
$$;
revoke all on function public.check_row_limit() from public, anon, authenticated;
revoke all on function public.check_space_limit() from public, anon, authenticated;

do $$
declare
  item record;
begin
  for item in
    select * from (values
      ('menus', 200), ('links', 5000), ('mind_maps', 1000), ('goals', 5000), ('notebooks', 1000), ('note_pages', 5000),
      ('study_sessions', 20000), ('drive_files', 5000), ('study_logs', 20000), ('news_saved', 5000)
    ) as t (tabela, maximo)
  loop
    execute format('drop trigger if exists limite_registros on public.%I', item.tabela);
    execute format(
      'create trigger limite_registros after insert on public.%I for each statement execute function public.check_row_limit(%s)',
      item.tabela, item.maximo);
    -- O navegador só precisa ler, criar, alterar e apagar.
    execute format('revoke truncate, references, trigger on public.%I from authenticated', item.tabela);
  end loop;
end $$;
revoke truncate, references, trigger on public.news_settings from authenticated;

drop trigger if exists limite_espaco on public.mind_maps;
create trigger limite_espaco after insert or update on public.mind_maps
  for each statement execute function public.check_space_limit();
drop trigger if exists limite_espaco on public.note_pages;
create trigger limite_espaco after insert or update on public.note_pages
  for each statement execute function public.check_space_limit();

-- MeuUniverso: tópicos de cada meta, com o assunto e o que já foi estudado.
-- Rode depois de 0011_limites.sql. Pode ser executado mais de uma vez.

alter table public.goals add column if not exists topics jsonb not null default '[]'::jsonb;
alter table public.goals drop constraint if exists goals_topicos;
alter table public.goals add constraint goals_topicos
  check (jsonb_typeof(topics) = 'array' and octet_length(topics::text) <= 600000);

-- Os tópicos também contam no espaço de 100 MB por conta.
create or replace function public.check_space_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select coalesce(sum(pg_column_size(m.data)), 0) from public.mind_maps m where m.user_id = auth.uid())
   + (select coalesce(sum(pg_column_size(p.content)), 0) from public.note_pages p where p.user_id = auth.uid())
   + (select coalesce(sum(pg_column_size(g.topics)), 0) from public.goals g where g.user_id = auth.uid())
   > 100000000 then
    raise exception 'limite de espaco atingido' using errcode = '54000';
  end if;
  return null;
end;
$$;
revoke all on function public.check_space_limit() from public, anon, authenticated;

drop trigger if exists limite_espaco on public.goals;
create trigger limite_espaco after insert or update on public.goals
  for each statement execute function public.check_space_limit();

-- MeuUniverso: liga cada horário do calendário ao tópico da meta.
-- Rode depois de 0012_topicos.sql. Pode ser executado mais de uma vez.

-- Sem chave estrangeira: se a meta for excluída, o horário continua e a ligação é ignorada.
alter table public.study_sessions add column if not exists goal_id uuid;
alter table public.study_sessions add column if not exists topic_id text;
alter table public.study_sessions drop constraint if exists study_sessions_topico;
alter table public.study_sessions add constraint study_sessions_topico check (char_length(topic_id) <= 60);

-- Horários criados pela importação antes desta ligação: reconhece pelo nome da meta e do tópico.
-- "assunto" repete a regra de src/lib/topics.ts (splitTopic); o tópico sem id vale pela posição (t0, t1…).
create or replace function pg_temp.assunto(texto text) returns text language sql immutable as $$
  select case
    when lead <> '' and char_length(lead) <= 90
     and char_length(replace(lead, '(', '')) = char_length(replace(lead, ')', '')) then lead
    else texto end
  from (select coalesce((regexp_match(texto, '^(.*?):\s'))[1], '') as lead) as p
$$;

with topicos as (
  select g.id as goal_id, g.user_id, g.menu_id, g.title as meta,
    coalesce(t.item ->> 'id', 't' || (t.ordem - 1)) as topic_id,
    t.item ->> 'day' as dia,
    case when coalesce(t.item ->> 'group', '') <> '' then pg_temp.assunto(t.item ->> 'group') || ': ' else '' end
      || pg_temp.assunto(t.item ->> 'text') as titulo
  from public.goals g
  cross join lateral jsonb_array_elements(g.topics) with ordinality as t (item, ordem)
), pares as (
  select distinct on (s.id) s.id, t.goal_id, t.topic_id
  from public.study_sessions s
  join topicos t on t.user_id = s.user_id and t.menu_id = s.menu_id
    and s.title = case when char_length(t.titulo) > 120 then left(t.titulo, 119) || '…' else t.titulo end
    and right(s.note, char_length('Meta: ' || t.meta)) = 'Meta: ' || t.meta
  where s.goal_id is null
  -- Dois tópicos de mesmo nome: fica o do mesmo dia.
  order by s.id, (t.dia is not distinct from s.day::text) desc, t.topic_id
)
update public.study_sessions s set goal_id = p.goal_id, topic_id = p.topic_id from pares p where p.id = s.id;
