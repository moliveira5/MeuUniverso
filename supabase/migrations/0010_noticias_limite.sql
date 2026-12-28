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
