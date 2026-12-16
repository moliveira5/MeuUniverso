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
