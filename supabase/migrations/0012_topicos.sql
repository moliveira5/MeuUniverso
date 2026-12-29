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
