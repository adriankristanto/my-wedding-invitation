-- PostgreSQL char_length counts code points. The shared request schemas
-- enforce the 1,000 / 500 grapheme limits. Bound UTF-8 storage separately.
alter table wedding.wishes
  drop constraint wishes_message_check,
  add constraint wishes_message_size_check
    check (btrim(message) <> '' and octet_length(message) <= 32768);

alter table wedding.rsvps
  drop constraint rsvps_dietary_restrictions_length_check,
  add constraint rsvps_dietary_restrictions_size_check
    check (octet_length(dietary_restrictions) <= 16384);
