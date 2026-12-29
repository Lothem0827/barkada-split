-- Removed members keep read access, so the join preview can tell a removed
-- viewer apart from a fresh joiner. The preview only returns active seats;
-- removed seats stay in the payload as tombstones.

create or replace function public.get_lakad_by_join_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trip public.lakads;
  v_uid text := auth.uid()::text;
  v_members jsonb;
  v_active_member_id text;
  v_viewer_removed boolean := false;
  v_viewer_request jsonb;
begin
  select * into v_trip
  from public.lakads
  where public.normalize_join_code(join_code) = public.normalize_join_code(p_code);
  if not found then
    return null;
  end if;

  v_members := coalesce(v_trip.payload->'members', '[]'::jsonb);

  if v_uid is not null then
    select value->>'id' into v_active_member_id
    from jsonb_array_elements(v_members) as value
    where value->>'claimedByUid' = v_uid
      and (value->>'leftAt') is null
    limit 1;

    if v_active_member_id is null then
      select exists (
        select 1
        from jsonb_array_elements(v_members) as value
        where value->>'claimedByUid' = v_uid
          and (value->>'leftAt') is not null
      ) into v_viewer_removed;
    end if;

    select value into v_viewer_request
    from jsonb_array_elements(coalesce(v_trip.payload->'seatRequests', '[]'::jsonb)) as value
    where value->>'requesterUid' = v_uid
      and value->>'status' = 'pending'
    order by case
      when coalesce(value->>'ts', '') ~ '^[0-9]+$' then (value->>'ts')::bigint
      else 0
    end desc
    limit 1;
  end if;

  return jsonb_build_object(
    'id', v_trip.id,
    'joinCode', v_trip.join_code,
    'name', v_trip.payload->>'name',
    'treasurer', v_trip.payload->>'treasurer',
    'open', coalesce((v_trip.payload->>'open')::boolean, false),
    'gcash', coalesce(v_trip.payload->>'gcash', ''),
    'members', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', value->>'id',
          'name', value->>'name',
          'gcash', coalesce(value->>'gcash', ''),
          'claimedByUid', value->>'claimedByUid'
        )
      )
      from jsonb_array_elements(v_members) as value
      where (value->>'leftAt') is null
    ), '[]'::jsonb),
    'viewerRemoved', coalesce(v_viewer_removed, false),
    'viewerSeatRequest', v_viewer_request,
    'viewerActiveMemberId', v_active_member_id
  );
end;
$$;

create or replace function public.request_new_seat(p_trip_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_trip public.lakads;
  v_uid text := auth.uid()::text;
  v_members jsonb;
  v_requests jsonb;
  v_removed_member jsonb;
  v_existing_request jsonb;
  v_request jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;

  select * into v_trip from public.lakads where id = p_trip_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'missing');
  end if;

  v_members := coalesce(v_trip.payload->'members', '[]'::jsonb);

  if exists (
    select 1
    from jsonb_array_elements(v_members) as value
    where value->>'claimedByUid' = v_uid
      and (value->>'leftAt') is null
  ) then
    return jsonb_build_object('ok', false, 'reason', 'already-member');
  end if;

  select value into v_removed_member
  from jsonb_array_elements(v_members) as value
  where value->>'claimedByUid' = v_uid
    and (value->>'leftAt') is not null
  order by case
    when coalesce(value->>'leftAt', '') ~ '^[0-9]+$' then (value->>'leftAt')::bigint
    else 0
  end desc
  limit 1;

  if v_removed_member is null then
    return jsonb_build_object('ok', false, 'reason', 'not-removed');
  end if;

  v_requests := coalesce(v_trip.payload->'seatRequests', '[]'::jsonb);

  select value into v_existing_request
  from jsonb_array_elements(v_requests) as value
  where value->>'requesterUid' = v_uid
    and value->>'status' = 'pending'
  limit 1;
  if v_existing_request is not null then
    return jsonb_build_object('ok', true, 'request', v_existing_request);
  end if;

  if jsonb_array_length(v_requests) >= 100 then
    return jsonb_build_object('ok', false, 'reason', 'max');
  end if;

  v_request := jsonb_build_object(
    'id', 'sr' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
    'status', 'pending',
    'requesterUid', v_uid,
    'removedMemberId', v_removed_member->>'id',
    'name', coalesce(v_removed_member->>'name', '?'),
    'gcash', coalesce(v_removed_member->>'gcash', ''),
    'ts', (extract(epoch from clock_timestamp()) * 1000)::bigint
  );

  update public.lakads
  set payload = jsonb_set(v_trip.payload, '{seatRequests}', v_requests || jsonb_build_array(v_request)),
      updated_at = now()
  where id = p_trip_id;

  return jsonb_build_object('ok', true, 'request', v_request);
end;
$$;

revoke execute on function public.request_new_seat(text) from public, anon;
grant execute on function public.request_new_seat(text) to authenticated;
grant execute on function public.get_lakad_by_join_code(text) to anon, authenticated;
