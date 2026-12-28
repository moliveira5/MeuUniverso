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
