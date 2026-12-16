-- RawPeak Vault — Supabase PostgreSQL Schema (No-Login Open Vault + Share Links)
-- Run this SQL in your Supabase project's SQL Editor.

create extension if not exists pgcrypto;

-- 1. Albums / Folders (owner_id optional so anyone can create & share without an account)
create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  name text not null,
  description text,
  share_id text not null unique,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_albums_share_id on public.albums(share_id);

-- 2. Lossless Media Items (Photos & Videos)
create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  album_id uuid references public.albums(id) on delete set null,
  original_filename text not null,
  storage_key text not null unique,
  thumbnail_key text,
  mime_type text not null,
  media_type text not null check (media_type in ('photo', 'video')),
  file_format text not null,
  is_raw boolean not null default false,
  size_bytes bigint not null check (size_bytes >= 0),
  width integer,
  height integer,
  duration_seconds double precision,
  exif_data jsonb,
  share_id text not null unique,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_media_items_album_id on public.media_items(album_id);
create index if not exists idx_media_items_share_id on public.media_items(share_id);
create index if not exists idx_media_items_created_at on public.media_items(created_at desc);

-- Automatically update albums.updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_albums_updated_at on public.albums;
create trigger trg_albums_updated_at
  before update on public.albums
  for each row
  execute function public.set_updated_at();

-- 3. Row Level Security (Open link-based vault access without requiring login)
alter table public.albums enable row level security;
alter table public.media_items enable row level security;

drop policy if exists "Owners can manage their albums" on public.albums;
drop policy if exists "Anyone can manage albums" on public.albums;
create policy "Anyone can manage albums"
  on public.albums
  for all
  using (true)
  with check (true);

drop policy if exists "Owners can manage their media items" on public.media_items;
drop policy if exists "Anyone can manage media items" on public.media_items;
create policy "Anyone can manage media items"
  on public.media_items
  for all
  using (true)
  with check (true);

-- 4. Public Share Lookup Functions
create or replace function public.get_public_media_by_share_id(p_share_id text)
returns setof public.media_items
language sql
security definer
set search_path = public
as $$
  select m.*
  from public.media_items m
  left join public.albums a on a.id = m.album_id
  where m.share_id = p_share_id
    and (m.is_public = true or a.is_public = true)
  limit 1;
$$;

create or replace function public.get_public_album_by_share_id(p_share_id text)
returns setof public.albums
language sql
security definer
set search_path = public
as $$
  select *
  from public.albums
  where share_id = p_share_id
    and is_public = true
  limit 1;
$$;

create or replace function public.get_public_album_items(p_album_share_id text)
returns setof public.media_items
language sql
security definer
set search_path = public
as $$
  select m.*
  from public.media_items m
  inner join public.albums a on a.id = m.album_id
  where a.share_id = p_album_share_id
    and a.is_public = true
  order by m.created_at desc;
$$;

grant execute on function public.get_public_media_by_share_id(text) to anon, authenticated;
grant execute on function public.get_public_album_by_share_id(text) to anon, authenticated;
grant execute on function public.get_public_album_items(text) to anon, authenticated;
