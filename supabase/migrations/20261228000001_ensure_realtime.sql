-- Make sure the lakads table is published for Realtime on projects where the
-- original migration was applied before Realtime was enabled.
do $$
begin
  alter publication supabase_realtime add table public.lakads;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
