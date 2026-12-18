-- Only create missing roles. Re-running setup must never rotate a password.
\getenv owner_password OWNER_PASSWORD
\getenv api_password API_PASSWORD
\getenv admin_password ADMIN_PASSWORD

begin;
select pg_advisory_xact_lock(424244);
select format('create role %I login password %L', role_name, secret)
from (values
  ('wedding_owner', :'owner_password'),
  ('wedding_api', :'api_password'),
  ('wedding_admin', :'admin_password')
) as required(role_name, secret)
where not exists (select from pg_roles where rolname = role_name)
\gexec

do $$
begin
  if exists (
    select from pg_roles
    where rolname in ('wedding_owner', 'wedding_api', 'wedding_admin')
      and (not rolcanlogin or rolsuper or rolcreatedb or rolcreaterole
           or rolreplication or rolbypassrls)
  ) then
    raise exception 'Expected restricted wedding login roles. Check existing role attributes.';
  end if;
end $$;

grant create on database wedding to wedding_owner;
grant create on schema public to wedding_owner;
commit;
