-- Existing wishes remain visible and start unread.
alter table wedding.wishes
  add column hidden_at timestamptz,
  add column read_at timestamptz;

alter table wedding.guest_audit
  drop constraint guest_audit_action_check,
  add constraint guest_audit_action_check check (action in (
    'add', 'update', 'rotate-token', 'revoke', 'restore',
    'wish-hide', 'wish-restore', 'wish-mark-read'
  ));
