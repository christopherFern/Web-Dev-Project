-- Run after create_reviews.sql when setting up a new Supabase project.
alter table public.reviews
  add column if not exists username text not null default 'MovieVaultMember';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.reviews'::regclass
      and conname = 'reviews_username_format'
  ) then
    alter table public.reviews
      add constraint reviews_username_format
      check (username ~ '^[A-Za-z0-9_]{3,24}$');
  end if;
end $$;