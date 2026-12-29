-- Removed members (members with a leftAt timestamp) keep read access so their
-- devices receive the removal update and can hide the trip, but they can no
-- longer update or delete the trip.

create or replace function public.is_active_trip_member(trip public.lakads)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select trip.created_by = auth.uid()
    or exists (
      select 1
      from jsonb_array_elements(coalesce(trip.payload->'members', '[]'::jsonb)) as m
      where m->>'claimedByUid' = auth.uid()::text
        and (m->>'leftAt') is null
    )
    or exists (
      select 1
      from public.seat_locks sl
      where sl.trip_id = trip.id
        and sl.claimed_by_uid = auth.uid()
        and exists (
          select 1
          from jsonb_array_elements(coalesce(trip.payload->'members', '[]'::jsonb)) as m
          where m->>'id' = sl.member_id
            and (m->>'leftAt') is null
        )
    );
$$;

drop policy if exists lakads_update on public.lakads;
create policy lakads_update on public.lakads
  for update to authenticated
  using (public.is_active_trip_member(lakads))
  with check (public.is_active_trip_member(lakads));

drop policy if exists lakads_delete on public.lakads;
create policy lakads_delete on public.lakads
  for delete to authenticated
  using (
    public.is_active_trip_member(lakads)
    and (
      created_by = auth.uid()
      or exists (
        select 1
        from jsonb_array_elements(coalesce(payload->'members', '[]'::jsonb)) as m
        where m->>'id' = payload->>'treasurer'
          and m->>'claimedByUid' = auth.uid()::text
          and (m->>'leftAt') is null
      )
    )
  );
