-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text,
  preferred_language text not null default 'en' check (preferred_language in ('ko', 'en')),
  preferred_theme text not null default 'light' check (preferred_theme in ('light', 'dark')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', 'User'));
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Places table
create table public.places (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles on delete cascade not null,
  city_name_en text not null,
  city_name_ko text not null,
  country_en text not null,
  country_ko text not null,
  latitude float8 not null,
  longitude float8 not null,
  status text not null check (status in ('visited', 'bucket')),
  created_at timestamptz not null default now()
);

alter table public.places enable row level security;

create policy "Users can view own places"
  on public.places for select using (auth.uid() = user_id);
create policy "Users can insert own places"
  on public.places for insert with check (auth.uid() = user_id);
create policy "Users can update own places"
  on public.places for update using (auth.uid() = user_id);
create policy "Users can delete own places"
  on public.places for delete using (auth.uid() = user_id);

-- Photos table
create table public.photos (
  id uuid primary key default uuid_generate_v4(),
  place_id uuid references public.places on delete cascade not null,
  storage_path text not null,
  display_order int not null default 0,
  uploaded_at timestamptz not null default now()
);

alter table public.photos enable row level security;

create policy "Users can view own photos"
  on public.photos for select
  using (exists (
    select 1 from public.places where places.id = photos.place_id and places.user_id = auth.uid()
  ));
create policy "Users can insert own photos"
  on public.photos for insert
  with check (exists (
    select 1 from public.places where places.id = photos.place_id and places.user_id = auth.uid()
  ));
create policy "Users can delete own photos"
  on public.photos for delete
  using (exists (
    select 1 from public.places where places.id = photos.place_id and places.user_id = auth.uid()
  ));

-- Max 5 photos per place constraint
create or replace function public.check_photo_limit()
returns trigger as $$
begin
  if (select count(*) from public.photos where place_id = new.place_id) >= 5 then
    raise exception 'Maximum 5 photos per place';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger enforce_photo_limit
  before insert on public.photos
  for each row execute function public.check_photo_limit();

-- Create storage bucket
insert into storage.buckets (id, name, public) values ('photos', 'photos', false);

-- Storage RLS
create policy "Users can upload own photos"
  on storage.objects for insert
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can view own photos"
  on storage.objects for select
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can delete own photos"
  on storage.objects for delete
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
