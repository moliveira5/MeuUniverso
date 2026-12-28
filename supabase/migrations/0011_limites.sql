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
