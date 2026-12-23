-- Apply once to a new Supabase project. Auth provides auth.users and auth.uid().
begin;
create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 500 and text ~ '[^[:space:]]'),
  completed boolean not null default false,
  priority smallint not null default 2 check (priority between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index todos_user_id_idx on public.todos (user_id, created_at);
alter table public.todos enable row level security;
revoke all on public.todos from public, anon, authenticated;
grant select, delete on public.todos to authenticated;
grant insert (text, user_id, completed, priority), update (text, completed, priority) on public.todos to authenticated;
create policy todos_select_own on public.todos for select to authenticated
  using ((select auth.uid()) = user_id);
create policy todos_insert_own on public.todos for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy todos_update_own on public.todos for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy todos_delete_own on public.todos for delete to authenticated
  using ((select auth.uid()) = user_id);
create or replace function public.handle_todos_updated_at()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger on_todos_updated before update on public.todos
  for each row execute function public.handle_todos_updated_at();
commit;
