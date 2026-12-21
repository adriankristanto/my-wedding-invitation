-- Run as the schema owner after creating a dedicated wedding_admin login.
grant usage on schema wedding to wedding_admin;
grant select, insert on wedding.guests to wedding_admin;
grant update (name, seat_limit, default_language, secret_token_hash, token_rotated_at, revoked_at, updated_at)
  on wedding.guests to wedding_admin;
grant insert on wedding.guest_audit to wedding_admin;
grant select (guest_id, is_attending, dietary_restrictions, attendance_count, attendance_inferred, revision),
      insert (guest_id, is_attending, attendance_limit, attendance_count),
      update (is_attending, dietary_restrictions, attendance_count, attendance_inferred, revision, updated_at)
  on wedding.rsvps to wedding_admin;
grant select (guest_id, message, revision, updated_at, hidden_at, read_at),
      update (hidden_at, read_at) on wedding.wishes to wedding_admin;
