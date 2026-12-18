import type { Pool } from "pg";
import { AdminError } from "./csv.js";

type AdminWish = {
  reference: string;
  name: string;
  revoked: boolean;
  message: string;
  revision: number;
  updated_at: Date;
  hidden: boolean;
  unread: boolean;
};

export async function listWishes(pool: Pool, unreadOnly = false) {
  const { rows } = await pool.query<AdminWish>(
    `
    select g.reference, g.name, g.revoked_at is not null as revoked,
           w.message, w.revision, w.updated_at, w.hidden_at is not null as hidden,
           w.read_at is null as unread
    from wedding.wishes w join wedding.guests g on g.id = w.guest_id
    where not $1::boolean or w.read_at is null
    order by w.updated_at desc, g.reference
  `,
    [unreadOnly]
  );
  return rows;
}

// Keep guest text on one indented line so it cannot impersonate another entry.
function printable(text: string) {
  return text.replace(/[\p{Cc}\p{Bidi_Control}\u2028\u2029]+/gu, " ");
}

export function formatWish(wish: AdminWish) {
  const status = [
    wish.unread ? "unread" : "read",
    ...(wish.hidden ? ["hidden"] : wish.revoked ? [] : ["visible"]),
    ...(wish.revoked ? ["invitation revoked"] : [])
  ].join(", ");
  return `${wish.reference}  [${status}]  revision ${wish.revision}  ${wish.updated_at.toISOString()}  ${printable(wish.name)}\n  ${printable(wish.message)}`;
}

export const wishActions = ["hide", "restore", "mark-read"] as const;
type WishAction = (typeof wishActions)[number];

export async function moderateWish(
  pool: Pool,
  ref: string,
  action: WishAction,
  revision?: number
) {
  if (
    action !== "hide" &&
    (!Number.isInteger(revision) ||
      !revision ||
      revision < 1 ||
      revision > 2147483647)
  ) {
    throw new AdminError(
      "Use --revision with the positive revision number shown by wishes list."
    );
  }
  // Only these fixed SQL fragments are interpolated. The guest reference is bound.
  const field = action === "mark-read" ? "read_at" : "hidden_at";
  const restore = action === "restore";
  const result = await pool.query<{ revision: number; changed: boolean }>(
    `
    with target as (
      select w.guest_id, w.revision from wedding.wishes w
      join wedding.guests g on g.id = w.guest_id
      where g.reference = $1
      for update of w
    ), changed as (
      update wedding.wishes w
      set ${field} = ${restore ? "null" : "now()"}
      from target
      where target.guest_id = w.guest_id
        and ($4::integer is null or target.revision = $4)
        and w.${field} is ${restore ? "not null" : "null"}
      returning w.guest_id
    ), logged as (
      insert into wedding.guest_audit (guest_id, action, changed_fields)
      select guest_id, $2, array[$3::text] from changed
    )
    select revision, exists (select 1 from changed) as changed from target
  `,
    [ref, "wish-" + action, field, revision ?? null]
  );
  const row = result.rows[0];
  if (!row) throw new AdminError("No wish for " + ref);
  if (revision !== undefined && row.revision !== revision) {
    throw new AdminError(
      "Wish changed. Review the latest text with pnpm admin wishes list and retry with its revision."
    );
  }
  return row.changed;
}
