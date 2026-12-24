-- Reject writes that strip splitVersion 2 fields from a trip an older app cannot read.

create or replace function public.lakad_split_rank(payload jsonb)
returns int
language sql
immutable
as $$
  select coalesce((
    select max(rank)
    from (
      select case
        when coalesce((expense->>'splitVersion')::int, 0) >= 2 then 2
        when expense->>'method' = 'custom' then 2
        else 1
      end as rank
      from jsonb_array_elements(coalesce(payload->'expenses', '[]'::jsonb)) as expense
      union all
      select case
        when coalesce((expense->'pendingEdit'->>'splitVersion')::int, 0) >= 2 then 2
        when expense->'pendingEdit'->>'method' = 'custom' then 2
        else 1
      end
      from jsonb_array_elements(coalesce(payload->'expenses', '[]'::jsonb)) as expense
      where expense ? 'pendingEdit'
    ) ranks
  ), 1);
$$;

create or replace function public.guard_lakad_split_version()
returns trigger
language plpgsql
as $$
begin
  if public.lakad_split_rank(old.payload) >= 2 and public.lakad_split_rank(new.payload) < 2 then
    if exists (
      select 1
      from jsonb_array_elements(coalesce(old.payload->'expenses', '[]'::jsonb)) as old_expense
      where (
        coalesce((old_expense->>'splitVersion')::int, 0) >= 2
        or old_expense->>'method' = 'custom'
        or coalesce((old_expense->'pendingEdit'->>'splitVersion')::int, 0) >= 2
        or old_expense->'pendingEdit'->>'method' = 'custom'
      )
      and not (
        coalesce(new.payload->'deletedExpenseIds', '[]'::jsonb) ? (old_expense->>'id')
        or exists (
          select 1
          from jsonb_array_elements(coalesce(new.payload->'expenses', '[]'::jsonb)) as new_expense
          where new_expense->>'id' = old_expense->>'id'
        )
      )
    ) then
      raise exception 'split version downgrade';
    end if;
  end if;
  if exists (
    select 1
    from jsonb_array_elements(coalesce(old.payload->'expenses', '[]'::jsonb)) as old_expense
    where coalesce((old_expense->>'splitVersion')::int, 0) >= 2
      and not exists (
        select 1
        from jsonb_array_elements(coalesce(new.payload->'expenses', '[]'::jsonb)) as new_expense
        where new_expense->>'id' = old_expense->>'id'
          and (
            coalesce((new_expense->>'splitVersion')::int, 0) >= 2
            or new_expense->>'id' = any (
              select jsonb_array_elements_text(coalesce(new.payload->'deletedExpenseIds', '[]'::jsonb))
            )
          )
      )
      and not (coalesce(new.payload->'deletedExpenseIds', '[]'::jsonb) ? (old_expense->>'id'))
  ) then
    raise exception 'split version stripped';
  end if;
  return new;
end;
$$;

drop trigger if exists lakads_guard_split_version on public.lakads;
create trigger lakads_guard_split_version
  before update on public.lakads
  for each row
  execute function public.guard_lakad_split_version();
