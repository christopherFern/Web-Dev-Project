grant delete on public.reviews to authenticated;

drop policy if exists "Users can delete their own reviews"
  on public.reviews;

create policy "Users can delete their own reviews"
  on public.reviews
  for delete
  to authenticated
  using (user_id = (select auth.uid()));