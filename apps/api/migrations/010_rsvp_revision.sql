-- Revision 0 in a request means the guest saw no response yet.
alter table wedding.rsvps
  add column revision integer not null default 1 check (revision > 0);
