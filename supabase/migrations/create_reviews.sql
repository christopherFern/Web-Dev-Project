create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  movie_id bigint not null check (movie_id > 0),
  movie_title text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null
    check (char_length(trim(review_text)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index reviews_movie_id_created_at
  on public.reviews (movie_id, created_at desc);

alter table public.reviews enable row level security;

grant select on public.reviews to anon, authenticated;
grant insert on public.reviews to authenticated;

create policy "Anyone can read reviews"
  on public.reviews for select
  to anon, authenticated
  using (true);

create policy "Users can add their own reviews"
  on public.reviews for insert
  to authenticated
  with check (user_id = (select auth.uid()));