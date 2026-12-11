create schema wedding;

create table wedding.guests (
    -- always generated (not manually)
    -- as identity (auto increment)
    id bigint generated always as identity primary key,
    -- text and varchar are the same in postgres
    name text not null,
    -- make sure seat limit cannot be 0 or negative
    seat_limit int not null check (seat_limit >= 1),
    secret_token text not null unique
);

create table wedding.rsvps (
    id bigint generated always as identity primary key,
    -- preserves 1-1 relationship with guest table (unique)
    guest_id bigint unique not null references wedding.guests(id) on delete cascade,
    is_attending boolean not null,
    dietary_restrictions text check (char_length(trim(dietary_restrictions)) <= 500),
    -- best practice to use timestamp with time zone for logging
    -- default now() only runs when the row is created, so we can use it for created_at and updated_at, but we will need to update updated_at manually when the row is updated
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now()
);

create table wedding.wishes (
    id bigint generated always as identity primary key,
    guest_id bigint unique not null references wedding.guests(id) on delete cascade,
    -- avoids spaces only or empty messages, and limits to 1000 characters
    message text not null check (char_length(trim(message)) between 1 and 1000),
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now()
);

create table wedding.characters (
    id bigint generated always as identity primary key,
    guest_id bigint unique not null references wedding.guests(id) on delete cascade,
    customisations jsonb not null,
    created_at timestamp with time zone not null default now(),
    updated_at timestamp with time zone not null default now()
);

-- since the app will show the latest wishes first, we can create an index on the created_at column to speed up queries that order by this column
create index idx_wishes_created_at on wedding.wishes(created_at desc);