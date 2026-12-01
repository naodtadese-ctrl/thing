-- In Supabase: SQL Editor > New query > einfuegen > Run
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.entries enable row level security;
create policy "eigene lesen"   on public.entries for select using (auth.uid() = user_id);
create policy "eigene neu"     on public.entries for insert with check (auth.uid() = user_id);
create policy "eigene aendern" on public.entries for update using (auth.uid() = user_id);
create policy "eigene loeschen" on public.entries for delete using (auth.uid() = user_id);
