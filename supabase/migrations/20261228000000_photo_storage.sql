-- Public bucket for expense and wrapped photos.
-- Paths include random UUIDs so objects are unguessable; writes require a signed-in user.
insert into storage.buckets (id, name, public)
values ('trip-photos', 'trip-photos', true)
on conflict (id) do update set public = true;

drop policy if exists trip_photos_read on storage.objects;
create policy trip_photos_read on storage.objects
  for select to public
  using (bucket_id = 'trip-photos');

drop policy if exists trip_photos_insert on storage.objects;
create policy trip_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'trip-photos');

drop policy if exists trip_photos_update on storage.objects;
create policy trip_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'trip-photos')
  with check (bucket_id = 'trip-photos');

drop policy if exists trip_photos_delete on storage.objects;
create policy trip_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'trip-photos');
