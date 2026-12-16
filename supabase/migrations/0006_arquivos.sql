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
