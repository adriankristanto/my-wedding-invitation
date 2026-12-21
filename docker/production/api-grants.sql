grant usage on schema wedding to wedding_api;
grant select (id, name, seat_limit, default_language, secret_token_hash, revoked_at)
  on wedding.guests to wedding_api;
grant select, insert (guest_id, is_attending, dietary_restrictions, attendance_limit, attendance_count, attendance_inferred),
  update (is_attending, dietary_restrictions, updated_at, attendance_limit, attendance_count, attendance_inferred, revision)
  on wedding.rsvps to wedding_api;
-- Edits advance revision and reset read status. Only the admin can hide wishes.
grant select, insert (guest_id, message), update (message, updated_at, revision, read_at)
  on wedding.wishes to wedding_api;
grant select, insert (guest_id, customisations), update (customisations, updated_at)
  on wedding.characters to wedding_api;
