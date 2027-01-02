-- PharmaCare: close the database to the public key.
--
-- The app talks to Supabase only from its own server, with the service_role
-- key, which bypasses row level security. The anon key is meant to be public
-- (it ships in the browser bundle), so while RLS is off anyone who copies it
-- can read and write every table: users and their password hashes, orders with
-- customers' phones and addresses, prescriptions, and the takings.
--
-- Run this once in the Supabase dashboard: Project -> SQL Editor -> paste -> Run.
-- It is safe to run again.
--
-- Nothing in the app needs to change: the server keeps using the service_role
-- key, which is not affected by RLS.

do $$
declare
  t text;
  tables text[] := array[
    'users',
    'products',
    'orders',
    'order_items',
    'sales',
    'returns',
    'notifications',
    'prescription_requests',
    'product_batches'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;

-- The prescription photos are medicine paperwork: the bucket stays private and
-- the app hands out short-lived signed links instead.
update storage.buckets set public = false where id = 'prescriptions';

-- Check the result: every row should read rowsecurity = true.
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
