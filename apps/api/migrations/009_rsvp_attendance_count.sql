-- Mirror capacity through a cascading FK so both RSVP writes and concurrent
-- seat-limit edits obey the same constraint, including direct SQL and imports.
alter table wedding.guests add unique (id, seat_limit);
alter table wedding.rsvps
  add column attendance_limit integer,
  add column attendance_count integer,
  add column attendance_inferred boolean not null default false;

-- Do not change submission timestamps or create responses for pending guests.
update wedding.rsvps r set
  attendance_limit = g.seat_limit,
  attendance_count = case when r.is_attending then g.seat_limit else 0 end,
  attendance_inferred = r.is_attending
from wedding.guests g where g.id = r.guest_id;

alter table wedding.rsvps
  alter column attendance_limit set not null,
  alter column attendance_count set not null,
  add constraint rsvp_capacity foreign key (guest_id, attendance_limit)
    references wedding.guests(id, seat_limit) on update cascade on delete cascade,
  add constraint rsvp_attendance_valid check (
    (is_attending and attendance_count between 1 and attendance_limit)
    or (not is_attending and attendance_count = 0 and not attendance_inferred)
  );

alter table wedding.guest_audit
  drop constraint guest_audit_action_check,
  add constraint guest_audit_action_check
    check (action in (
      'add', 'update', 'rotate-token', 'revoke', 'restore',
      'wish-hide', 'wish-restore', 'wish-mark-read', 'update-rsvp'
    ));
