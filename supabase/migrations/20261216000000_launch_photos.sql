-- Launch photographs edited from the store dashboard.
-- Apply in the Supabase SQL editor after the admin dashboard migration.

create table if not exists public.site_content (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;
revoke all on table public.site_content from anon, authenticated;
grant select on table public.site_content to anon;
drop policy if exists "Public can read launch photographs" on public.site_content;
create policy "Public can read launch photographs"
  on public.site_content for select to anon
  using (key = 'launch_photos');

insert into storage.buckets (id, name, public)
values ('launch-photos', 'launch-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view launch photos" on storage.objects;
create policy "Public can view launch photos"
  on storage.objects for select to anon
  using (bucket_id = 'launch-photos');
