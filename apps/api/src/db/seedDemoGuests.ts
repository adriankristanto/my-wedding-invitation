import type { PoolClient } from "pg";
import { hashToken } from "../invitationToken.js";

const demos = [
  {
    reference: "G9001",
    name: "Alice & Bob",
    seats: 2,
    token: "alice-bob-secret-token-demo",
    response: {
      attending: true,
      dietary: "No dietary restrictions",
      wish: "Hope to see you there!",
      avatar: {
        skinTone: "peach",
        hairStyle: "bob",
        hairColor: "charcoal",
        topColor: "gold",
        bottomType: "skirt",
        bottomColor: "ivory",
        shoeColor: "teal",
        accessories: "sc,gl"
      }
    }
  },
  {
    reference: "G9002",
    name: "Charlie",
    seats: 1,
    token: "charlie-secret-token-demo",
    response: {
      attending: false,
      dietary: null,
      wish: "Wishing you both a lifetime of happiness.",
      avatar: {
        skinTone: "brown",
        hairStyle: "curly",
        hairColor: "brown",
        topColor: "red",
        bottomType: "trousers",
        bottomColor: "charcoal",
        shoeColor: "ivory",
        accessories: "bd,ms"
      }
    }
  },
  {
    reference: "G9003",
    name: "David & Eve",
    seats: 3,
    token: "david-eve-secret-token-demo"
  }
];

// Run inside the seed transaction. A legacy guest may already own this reference,
// or an older demo may have the same token under another reference.
export async function seedDemoGuests(client: PoolClient) {
  // Migration 004 used G900<id> for every existing guest. After rotation
  // neither the hash nor the display name can identify the old fixture.
  // Lock candidates until commit so a concurrent rotation cannot free a
  // demo token between this check and the inserts.
  const legacy = await client.query<{ rotated: boolean }>(`
    select g.token_rotated_at is not null as rotated
    from wedding.guests g
    where g.reference = 'G900' || g.id::text
      and not exists (
        select 1 from wedding.guest_audit a
        where a.guest_id = g.id and a.action = 'add'
      )
    order by g.reference
    for share of g
  `);
  if (legacy.rows.some((row) => row.rotated)) return "skipped";

  for (const { reference, name, seats, token, response } of demos) {
    const { rows } = await client.query<{ id: string }>(
      `insert into wedding.guests (reference, name, seat_limit, secret_token_hash)
       values ($1, $2, $3, $4)
       on conflict do nothing returning id`,
      [reference, name, seats, hashToken(token)]
    );
    const id = rows[0]?.id;
    if (!id || !response) continue;
    await client.query(
      "insert into wedding.rsvps (guest_id, is_attending, dietary_restrictions, attendance_limit, attendance_count) values ($1, $2, $3, $4, $5)",
      [
        id,
        response.attending,
        response.dietary,
        seats,
        response.attending ? seats : 0
      ]
    );
    await client.query(
      "insert into wedding.wishes (guest_id, message) values ($1, $2)",
      [id, response.wish]
    );
    await client.query(
      "insert into wedding.characters (guest_id, customisations) values ($1, $2)",
      [id, response.avatar]
    );
  }
  return "completed";
}
