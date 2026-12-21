-- Independent expectations for G001..G250, including unused invitations.
-- Report only fixture references. A later write can invalidate a successful read-back.
with fixtures as (
  select i, lpad((i + 1)::text, 3, '0') as suffix, i < :submitted as submitted
  from generate_series(0, 249) as series(i)
), expected as (
  select 'G' || suffix as reference,
         'Guest ' || suffix as name,
         case when submitted then i % 5 <> 4 end as attending,
         case when submitted then case when i % 5 = 4 then 0 else 1 + i % 2 end end as headcount,
         case when submitted and i % 3 = 0 then 'Congratulations from Guest ' || suffix end as message,
         case when submitted and i % 4 = 0 then '{"hair":"bob"}'::jsonb end as avatar
  from fixtures
), actual as (
  select g.reference, g.name, g.seat_limit, g.revoked_at,
         r.is_attending, r.attendance_count, r.attendance_inferred, r.dietary_restrictions, w.message, w.hidden_at, c.customisations
  from wedding.guests g
  left join wedding.rsvps r on r.guest_id = g.id
  left join wedding.wishes w on w.guest_id = g.id
  left join wedding.characters c on c.guest_id = g.id
)
select coalesce(string_agg(reference, ', ' order by reference), 'ok')
from expected e full join actual a using (reference)
where a.name is distinct from e.name
   or a.seat_limit is distinct from 2
   or a.revoked_at is not null
   or a.is_attending is distinct from e.attending
   or a.attendance_count is distinct from e.headcount
   or a.attendance_inferred is true
   or a.dietary_restrictions is not null
   or a.message is distinct from e.message
   or a.hidden_at is not null
   or a.customisations is distinct from e.avatar;
