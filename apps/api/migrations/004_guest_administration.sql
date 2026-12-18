-- Preserve existing links and IDs. Reserve a separate numeric range for legacy rows.
alter table wedding.guests add column reference text;
update wedding.guests set reference = 'G900' || id::text;

alter table wedding.guests
  alter column reference set not null,
  add unique (reference),
  add check (reference ~ '^G[0-9]{3,}$'),
  add check (name = btrim(name) and char_length(name) between 1 and 200
             and name !~ '^[[:space:]]|[[:space:]]$|[[:cntrl:]]'),
  add check (seat_limit <= 20),
  add column revoked_at timestamptz,
  add column token_rotated_at timestamptz,
  add column created_at timestamptz not null default now(),
  add column updated_at timestamptz not null default now();

alter table wedding.guests rename column secret_token to secret_token_hash;
alter table wedding.guests alter column secret_token_hash type bytea
  using sha256(convert_to(secret_token_hash, 'UTF8'));
alter table wedding.guests add check (octet_length(secret_token_hash) = 32);

create table wedding.guest_audit (
  id bigint generated always as identity primary key,
  guest_id bigint not null references wedding.guests(id),
  action text not null check (action in ('add','update','rotate-token','revoke','restore')),
  changed_fields text[] not null,
  actor text not null default session_user,
  created_at timestamptz not null default now()
);
