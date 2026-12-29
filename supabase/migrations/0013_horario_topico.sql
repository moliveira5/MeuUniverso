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
