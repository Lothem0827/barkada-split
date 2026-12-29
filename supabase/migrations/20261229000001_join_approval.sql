-- Opt-in join approval. When payload.requireJoinApproval is true, new joiners
-- create a pending seat request instead of binding a member directly. The
-- treasurer resolves it through resolve_join_request.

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
      and value->>'status' in ('pending', 'rejected')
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
    'requireJoinApproval', coalesce((v_trip.payload->>'requireJoinApproval')::boolean, false),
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

create or replace function public.claim_seat(
  p_trip_id text,
  p_member_id text,
  p_name text default '',
  p_gcash text default '',
  p_pin text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_trip public.lakads;
  v_members jsonb;
  v_member jsonb;
  v_next_id text;
  v_uid text := auth.uid()::text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;

  -- FIX: lock the row so two people claiming at once don't overwrite each other
  select * into v_trip from public.lakads where id = p_trip_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'missing');
  end if;

  v_members := coalesce(v_trip.payload->'members', '[]'::jsonb);

  if coalesce((v_trip.payload->>'requireJoinApproval')::boolean, false) is true then
    if p_member_id = 'new' then
      return jsonb_build_object('ok', false, 'reason', 'approval-required');
    end if;
    select value into v_member
    from jsonb_array_elements(v_members) as value
    where value->>'id' = p_member_id;
    if v_member is null then
      return jsonb_build_object('ok', false, 'reason', 'missing-seat');
    end if;
    if coalesce(v_member->>'claimedByUid', '') <> v_uid
      or (v_member->>'leftAt') is not null then
      return jsonb_build_object('ok', false, 'reason', 'approval-required');
    end if;
  end if;

  if p_member_id = 'new' then
    if coalesce((v_trip.payload->>'open')::boolean, false) is not true then
      return jsonb_build_object('ok', false, 'reason', 'closed');
    end if;
    if jsonb_array_length(v_members) >= 60 then
      return jsonb_build_object('ok', false, 'reason', 'max');
    end if;
    v_next_id := 'm' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    v_member := jsonb_build_object(
      'id', v_next_id,
      'name', left(trim(p_name), 40),
      'gcash', left(trim(p_gcash), 30),
      'claimedByUid', v_uid,
      'joinedAt', (extract(epoch from clock_timestamp()) * 1000)::bigint
    );
    v_members := v_members || jsonb_build_array(v_member);
  else
    select value into v_member
    from jsonb_array_elements(v_members) as value
    where value->>'id' = p_member_id;
    if v_member is null then
      return jsonb_build_object('ok', false, 'reason', 'missing-seat');
    end if;
    if coalesce(v_member->>'claimedByUid', '') <> '' and v_member->>'claimedByUid' <> v_uid then
      return jsonb_build_object('ok', false, 'reason', 'locked');
    end if;
    v_member := v_member || jsonb_build_object(
      'gcash', case when length(trim(p_gcash)) > 0 then left(trim(p_gcash), 30) else coalesce(v_member->>'gcash', '') end,
      'claimedByUid', v_uid
    );
    v_members := (
      select jsonb_agg(case when value->>'id' = p_member_id then v_member else value end)
      from jsonb_array_elements(v_members) as value
    );
    v_next_id := p_member_id;
  end if;

  update public.lakads
  set payload = jsonb_set(v_trip.payload, '{members}', v_members),
      updated_at = now()
  where id = p_trip_id
  returning * into v_trip;

  insert into public.seat_locks (trip_id, member_id, claimed_by_uid, pin_hash, pin_attempts, updated_at)
  values (
    p_trip_id,
    v_next_id,
    auth.uid(),
    case when p_pin ~ '^\d{4}$' then public.pin_digest(p_trip_id, v_next_id, p_pin) else null end,
    0,
    now()
  )
  on conflict (trip_id, member_id) do update
    set claimed_by_uid = excluded.claimed_by_uid,
        pin_hash = coalesce(excluded.pin_hash, public.seat_locks.pin_hash),
        pin_attempts = 0,
        pin_locked_until = null,
        updated_at = now();

  return jsonb_build_object('ok', true, 'trip', v_trip.payload);
end;
$$;

create or replace function public.request_join_seat(
  p_trip_id text,
  p_member_id text default '',
  p_name text default '',
  p_gcash text default ''
)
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
  v_member jsonb;
  v_existing_request jsonb;
  v_request jsonb;
  v_member_id text := nullif(trim(coalesce(p_member_id, '')), '');
  v_name text;
  v_gcash text := left(trim(coalesce(p_gcash, '')), 30);
  v_ts bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;
  if v_member_id = 'new' then
    v_member_id := null;
  end if;

  select * into v_trip from public.lakads where id = p_trip_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'missing');
  end if;
  if coalesce((v_trip.payload->>'requireJoinApproval')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'not-required');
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

  v_requests := coalesce(v_trip.payload->'seatRequests', '[]'::jsonb);
  select value into v_existing_request
  from jsonb_array_elements(v_requests) as value
  where value->>'requesterUid' = v_uid
    and value->>'status' = 'pending'
  limit 1;
  if v_existing_request is not null then
    return jsonb_build_object('ok', true, 'request', v_existing_request);
  end if;

  if (
    select count(*)
    from jsonb_array_elements(v_requests) as value
    where value->>'status' = 'pending'
  ) >= 100 then
    return jsonb_build_object('ok', false, 'reason', 'max');
  end if;

  if v_member_id is not null then
    select value into v_member
    from jsonb_array_elements(v_members) as value
    where value->>'id' = v_member_id;
    if v_member is null or (v_member->>'leftAt') is not null then
      return jsonb_build_object('ok', false, 'reason', 'missing-seat');
    end if;
    if coalesce(v_member->>'claimedByUid', '') <> '' then
      if v_member->>'claimedByUid' = v_uid then
        return jsonb_build_object('ok', false, 'reason', 'already-member');
      end if;
      return jsonb_build_object('ok', false, 'reason', 'locked');
    end if;
    v_name := left(trim(coalesce(nullif(v_member->>'name', ''), p_name, '')), 40);
    if v_name = '' then
      v_name := '?';
    end if;
    if v_gcash = '' then
      v_gcash := left(trim(coalesce(v_member->>'gcash', '')), 30);
    end if;
  else
    if coalesce((v_trip.payload->>'open')::boolean, false) is not true then
      return jsonb_build_object('ok', false, 'reason', 'closed');
    end if;
    v_name := left(trim(coalesce(p_name, '')), 40);
    if v_name = '' then
      return jsonb_build_object('ok', false, 'reason', 'missing-name');
    end if;
    if exists (
      select 1
      from jsonb_array_elements(v_members) as value
      where (value->>'leftAt') is null
        and lower(trim(coalesce(value->>'name', ''))) = lower(v_name)
    ) then
      return jsonb_build_object('ok', false, 'reason', 'name-taken');
    end if;
  end if;

  v_request := jsonb_build_object(
    'id', 'jr' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
    'kind', 'join',
    'status', 'pending',
    'requesterUid', v_uid,
    'name', v_name,
    'gcash', v_gcash,
    'ts', v_ts
  );
  if v_member_id is not null then
    v_request := v_request || jsonb_build_object('memberId', v_member_id);
  end if;

  update public.lakads
  set payload = jsonb_set(v_trip.payload, '{seatRequests}', v_requests || jsonb_build_array(v_request)),
      updated_at = now()
  where id = p_trip_id;

  return jsonb_build_object('ok', true, 'request', v_request);
end;
$$;

create or replace function public.resolve_join_request(
  p_trip_id text,
  p_request_id text,
  p_action text
)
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
  v_request jsonb;
  v_member jsonb;
  v_name text;
  v_gcash text;
  v_member_id text;
  v_requester text;
  v_next_id text;
  v_action text := lower(trim(coalesce(p_action, '')));
  v_ts bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'auth');
  end if;
  if v_action <> 'approve' and v_action <> 'reject' then
    return jsonb_build_object('ok', false, 'reason', 'action');
  end if;

  select * into v_trip from public.lakads where id = p_trip_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'missing');
  end if;

  if not exists (
    select 1
    from jsonb_array_elements(coalesce(v_trip.payload->'members', '[]'::jsonb)) as m
    where m->>'id' = v_trip.payload->>'treasurer'
      and m->>'claimedByUid' = v_uid
      and (m->>'leftAt') is null
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not-treasurer');
  end if;

  v_members := coalesce(v_trip.payload->'members', '[]'::jsonb);
  v_requests := coalesce(v_trip.payload->'seatRequests', '[]'::jsonb);

  select value into v_request
  from jsonb_array_elements(v_requests) as value
  where value->>'id' = p_request_id
  limit 1;

  if v_request is null then
    return jsonb_build_object('ok', false, 'reason', 'missing-request');
  end if;
  if v_request->>'status' <> 'pending' then
    return jsonb_build_object('ok', false, 'reason', 'not-pending');
  end if;
  if coalesce(v_request->>'kind', 'rejoin') <> 'join' then
    return jsonb_build_object('ok', false, 'reason', 'rejoin');
  end if;

  if v_action = 'reject' then
    v_requests := (
      select jsonb_agg(
        case
          when value->>'id' = p_request_id then value || jsonb_build_object('status', 'rejected', 'resolvedAt', v_ts)
          else value
        end
      )
      from jsonb_array_elements(v_requests) as value
    );
    update public.lakads
    set payload = jsonb_set(v_trip.payload, '{seatRequests}', v_requests),
        updated_at = now()
    where id = p_trip_id
    returning * into v_trip;
    return jsonb_build_object('ok', true, 'status', 'rejected', 'trip', v_trip.payload);
  end if;

  v_requester := coalesce(v_request->>'requesterUid', '');
  if v_requester !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad-request');
  end if;

  if exists (
    select 1
    from jsonb_array_elements(v_members) as value
    where value->>'claimedByUid' = v_requester
      and (value->>'leftAt') is null
  ) then
    v_requests := (
      select jsonb_agg(
        case
          when (value->>'id' = p_request_id)
            or ((value->>'status') = 'pending' and value->>'requesterUid' = v_requester)
            then value || jsonb_build_object('status', 'approved', 'resolvedAt', v_ts)
          else value
        end
      )
      from jsonb_array_elements(v_requests) as value
    );
    update public.lakads
    set payload = jsonb_set(v_trip.payload, '{seatRequests}', v_requests),
        updated_at = now()
    where id = p_trip_id
    returning * into v_trip;
    return jsonb_build_object('ok', true, 'status', 'approved', 'trip', v_trip.payload);
  end if;

  -- If the requester was removed while waiting, ignore the stale join request.
  if exists (
    select 1
    from jsonb_array_elements(v_members) as value
    where value->>'claimedByUid' = v_requester
      and (value->>'leftAt') is not null
  ) then
    v_requests := (
      select jsonb_agg(
        case
          when (value->>'id' = p_request_id)
            or ((value->>'status') = 'pending' and value->>'requesterUid' = v_requester)
            then value || jsonb_build_object('status', 'approved', 'resolvedAt', v_ts)
          else value
        end
      )
      from jsonb_array_elements(v_requests) as value
    );
    update public.lakads
    set payload = jsonb_set(v_trip.payload, '{seatRequests}', v_requests),
        updated_at = now()
    where id = p_trip_id
    returning * into v_trip;
    return jsonb_build_object('ok', true, 'status', 'approved', 'trip', v_trip.payload);
  end if;

  v_member_id := nullif(trim(coalesce(v_request->>'memberId', '')), '');
  v_name := left(trim(coalesce(v_request->>'name', '')), 40);
  v_gcash := left(trim(coalesce(v_request->>'gcash', '')), 30);

  if v_member_id is not null then
    select value into v_member
    from jsonb_array_elements(v_members) as value
    where value->>'id' = v_member_id;
    if v_member is null
      or (v_member->>'leftAt') is not null
      or coalesce(v_member->>'claimedByUid', '') <> '' then
      return jsonb_build_object('ok', false, 'reason', 'seat-taken');
    end if;
    v_member := v_member || jsonb_build_object(
      'gcash', case when length(v_gcash) > 0 then v_gcash else coalesce(v_member->>'gcash', '') end,
      'claimedByUid', v_requester
    );
    v_members := (
      select jsonb_agg(case when value->>'id' = v_member_id then v_member else value end)
      from jsonb_array_elements(v_members) as value
    );
  else
    if (
      select count(*)
      from jsonb_array_elements(v_members) as value
      where (value->>'leftAt') is null
    ) >= 60 then
      return jsonb_build_object('ok', false, 'reason', 'max');
    end if;
    if v_name = '' then
      return jsonb_build_object('ok', false, 'reason', 'missing-name');
    end if;
    if exists (
      select 1
      from jsonb_array_elements(v_members) as value
      where (value->>'leftAt') is null
        and lower(trim(coalesce(value->>'name', ''))) = lower(v_name)
    ) then
      return jsonb_build_object('ok', false, 'reason', 'name-taken');
    end if;
    v_next_id := 'm' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    v_member := jsonb_build_object(
      'id', v_next_id,
      'name', v_name,
      'gcash', v_gcash,
      'claimedByUid', v_requester
    );
    if jsonb_array_length(coalesce(v_trip.payload->'expenses', '[]'::jsonb)) > 0 then
      v_member := v_member || jsonb_build_object('joinedAt', v_ts);
    end if;
    v_members := v_members || jsonb_build_array(v_member);
    v_member_id := v_next_id;
  end if;

  v_requests := (
    select jsonb_agg(
      case
        when (value->>'id' = p_request_id)
          or ((value->>'status') = 'pending' and value->>'requesterUid' = v_requester)
          then value || jsonb_build_object('status', 'approved', 'resolvedAt', v_ts)
        else value
      end
    )
    from jsonb_array_elements(v_requests) as value
  );

  update public.lakads
  set payload = jsonb_set(
        jsonb_set(v_trip.payload, '{members}', v_members),
        '{seatRequests}',
        v_requests
      ),
      updated_at = now()
  where id = p_trip_id
  returning * into v_trip;

  insert into public.seat_locks (trip_id, member_id, claimed_by_uid, pin_hash, pin_attempts, updated_at)
  values (p_trip_id, v_member_id, v_requester::uuid, null, 0, now())
  on conflict (trip_id, member_id) do update
    set claimed_by_uid = excluded.claimed_by_uid,
        pin_hash = coalesce(public.seat_locks.pin_hash, excluded.pin_hash),
        pin_attempts = 0,
        pin_locked_until = null,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'approved', 'memberId', v_member_id, 'trip', v_trip.payload);
end;
$$;

revoke execute on function public.request_join_seat(text, text, text, text) from public, anon;
grant execute on function public.request_join_seat(text, text, text, text) to authenticated;
revoke execute on function public.resolve_join_request(text, text, text) from public, anon;
grant execute on function public.resolve_join_request(text, text, text) to authenticated;
grant execute on function public.get_lakad_by_join_code(text) to anon, authenticated;
