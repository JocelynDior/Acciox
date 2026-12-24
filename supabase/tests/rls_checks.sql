-- supabase/tests/rls_checks.sql (Phase 20)
-- Checks the database rules: a pending user, or a user from another company, cannot read company data.
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run. It only reads your data.
-- Read the result table: every row should say PASS.
--   FAIL    someone can see rows they should not. Fix the rule on that table before real users sign up.
--   SKIPPED there is no user or data to test with yet. Create test accounts and run it again.
-- It needs at least: one pending account, one approved client or staff account linked to a company,
-- and some data belonging to a second company.

drop table if exists rls_results;
create temp table rls_results (result text, check_name text, detail text);

do $$
declare
  person record;
  tbl record;
  allowed uuid[];
  visible bigint;
  existing bigint;
  filter text;
  pending_count int := 0;
  member_count int := 0;
begin
  -- 1. every table has row level security switched on
  insert into rls_results
  select case when c.relrowsecurity then 'PASS' else 'FAIL' end, 'row level security is on', c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p');

  -- 2. pending accounts, then 3. approved non-admin accounts looking at other companies
  for person in
    (select id, status, role from public.profiles where status = 'pending' limit 5)
    union all
    (select id, status, role from public.profiles where status = 'active' and role <> 'admin' limit 10)
  loop
    if person.status = 'pending' then
      pending_count := pending_count + 1;
      allowed := '{}';
    else
      member_count := member_count + 1;
      select coalesce(array_agg(company_id), '{}') into allowed from (
        select company_id from public.company_clients where client_id = person.id
        union
        select company_id from public.company_staff where staff_id = person.id
      ) mine;
    end if;

    -- the companies table itself, every table with a company_id, and (pending only) tax reports
    for tbl in
      select 'companies' as name, 'id' as col
      union all
      select c.table_name::text, 'company_id'
      from information_schema.columns c
      join information_schema.tables t using (table_schema, table_name)
      where c.table_schema = 'public' and c.column_name = 'company_id' and t.table_type = 'BASE TABLE'
      union all
      select 'tax_reports', null where person.status = 'pending'
    loop
      if tbl.col is null then
        filter := 'true';
      else
        filter := format('%I is not null and not (%I = any (%L::uuid[]))', tbl.col, tbl.col, allowed);
      end if;

      execute format('select count(*) from public.%I where %s', tbl.name, filter) into existing;

      -- become that person, the way a request from the website does
      perform set_config('request.jwt.claims', json_build_object('sub', person.id, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', person.id::text, true);
      perform set_config('role', 'authenticated', true);
      begin
        execute format('select count(*) from public.%I where %s', tbl.name, filter) into visible;
      exception when insufficient_privilege then
        visible := 0; -- no permission at all is also a pass
      end;
      perform set_config('role', 'none', true);

      insert into rls_results values (
        case when visible > 0 then 'FAIL' when existing = 0 then 'SKIPPED' else 'PASS' end,
        format('%s %s cannot read %s', person.status, person.role,
               case when person.status = 'pending' then tbl.name else 'other companies in ' || tbl.name end),
        format('user %s sees %s of %s rows', person.id, visible, existing)
      );
    end loop;
  end loop;

  if pending_count = 0 then
    insert into rls_results values ('SKIPPED', 'pending account checks', 'there is no pending account');
  end if;
  if member_count = 0 then
    insert into rls_results values ('SKIPPED', 'other-company checks', 'there is no approved client or staff account');
  end if;
end $$;

select * from rls_results order by case result when 'FAIL' then 0 when 'SKIPPED' then 1 else 2 end, check_name;
