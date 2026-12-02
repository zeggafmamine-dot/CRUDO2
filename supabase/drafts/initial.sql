-- Draft: apply ONLY in a new, dedicated CRUDO project after local RLS tests.
begin;
create table public.crudo_saves (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 128),
  schema_version integer not null check (schema_version = 1),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 5242880),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);
alter table public.crudo_saves enable row level security;
revoke all on public.crudo_saves from anon, authenticated;
grant select,insert,update,delete on public.crudo_saves to authenticated;
create policy crudo_save_read on public.crudo_saves for select to authenticated using ((select auth.uid()) = owner_id);
create policy crudo_save_insert on public.crudo_saves for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy crudo_save_update on public.crudo_saves for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy crudo_save_delete on public.crudo_saves for delete to authenticated using ((select auth.uid()) = owner_id);
-- Optional catalog metadata: read-only for authenticated players; imported by an administrator.
create table public.crudo_catalog_versions (
  id text primary key, source text not null, license text not null, imported_at timestamptz not null default now()
);
create table public.crudo_countries (
  catalog_id text not null references public.crudo_catalog_versions(id) on delete cascade,
  id text not null, name text not null, valid_from date, valid_until date,
  primary key(catalog_id,id), check(valid_until is null or valid_from is null or valid_until>=valid_from)
);
create table public.crudo_oil_fields (
  catalog_id text not null references public.crudo_catalog_versions(id) on delete cascade,
  id text not null, name text not null, country_hint text, lon double precision not null check(lon between -180 and 180),
  lat double precision not null check(lat between -90 and 90), discovery_year integer, source text not null,
  primary key(catalog_id,id)
);
create table public.crudo_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check(length(display_name) between 1 and 80)
);
alter table public.crudo_catalog_versions enable row level security;
alter table public.crudo_countries enable row level security;
alter table public.crudo_oil_fields enable row level security;
alter table public.crudo_profiles enable row level security;
revoke all on public.crudo_catalog_versions,public.crudo_countries,public.crudo_oil_fields,public.crudo_profiles from anon,authenticated;
grant select on public.crudo_catalog_versions,public.crudo_countries,public.crudo_oil_fields to authenticated;
grant select,insert,update,delete on public.crudo_profiles to authenticated;
create policy crudo_catalog_read on public.crudo_catalog_versions for select to authenticated using (true);
create policy crudo_countries_read on public.crudo_countries for select to authenticated using (true);
create policy crudo_fields_read on public.crudo_oil_fields for select to authenticated using (true);
create policy crudo_profile_read on public.crudo_profiles for select to authenticated using ((select auth.uid())=id);
create policy crudo_profile_insert on public.crudo_profiles for insert to authenticated with check ((select auth.uid())=id);
create policy crudo_profile_update on public.crudo_profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy crudo_profile_delete on public.crudo_profiles for delete to authenticated using ((select auth.uid())=id);
commit;
