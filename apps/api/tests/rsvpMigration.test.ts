import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it } from "vitest";
import { assertSafeToRunTests, createTestPool } from "./testDb.js";

it("upgrades populated 008 invitations through 009 and 010 without losing responses or audit history", async () => {
  const pool = createTestPool();
  try {
    await assertSafeToRunTests(pool);
    const db = await pool.connect();
    try {
      await db.query("begin");
      // Run the real SQL in a separate, transaction-scoped schema. Leave
      // the test suite's current schema and migration history untouched.
      const dir = join(import.meta.dirname, "../migrations");
      const files = (await readdir(dir))
        .filter((f) => f.endsWith(".sql"))
        .sort();
      async function apply(file: string) {
        const sql = await readFile(join(dir, file), "utf8");
        await db.query(sql.replace(/\bwedding\b/g, "rsvp_upgrade"));
      }
      for (const file of files.filter((f) => f < "009")) await apply(file);
      await db.query(`
        insert into rsvp_upgrade.guests(reference,name,seat_limit,secret_token_hash)
        select ref, ref, seats, sha256(convert_to(ref,'UTF8')) from
          (values ('G001',4),('G002',1),('G003',2),('G004',3)) g(ref,seats);
        insert into rsvp_upgrade.rsvps(guest_id,is_attending,dietary_restrictions,created_at,updated_at)
        select id, reference <> 'G003', case when reference='G001' then 'No nuts' end,
               '2026-10-01T00:00Z', '2026-11-02T00:00Z'
        from rsvp_upgrade.guests where reference <> 'G004';
        insert into rsvp_upgrade.guest_audit(guest_id,action,changed_fields)
        select id, action, array['hidden_at'] from rsvp_upgrade.guests
        cross join unnest(array['wish-hide','wish-restore','wish-mark-read']) as action
        where reference='G001';
      `);
      async function originalData() {
        const { rows } = await db.query(`
          select g.*,r.guest_id,r.is_attending,r.dietary_restrictions,r.created_at as submitted,r.updated_at as edited
          from rsvp_upgrade.guests g left join rsvp_upgrade.rsvps r on g.id=r.guest_id
          order by g.reference`);
        const audit = await db.query(
          "select * from rsvp_upgrade.guest_audit order by id"
        );
        return { rows, audit: audit.rows };
      }
      const before = await originalData();
      await apply("009_rsvp_attendance_count.sql");
      await apply("010_rsvp_revision.sql");
      expect(await originalData()).toEqual(before);
      const { rows } = await db.query(`
        select reference,attendance_limit,attendance_count,attendance_inferred,revision
        from rsvp_upgrade.guests g left join rsvp_upgrade.rsvps r on g.id=r.guest_id
        order by reference`);
      expect(rows).toEqual([
        {
          reference: "G001",
          attendance_limit: 4,
          attendance_count: 4,
          attendance_inferred: true,
          revision: 1
        },
        {
          reference: "G002",
          attendance_limit: 1,
          attendance_count: 1,
          attendance_inferred: true,
          revision: 1
        },
        {
          reference: "G003",
          attendance_limit: 2,
          attendance_count: 0,
          attendance_inferred: false,
          revision: 1
        },
        {
          reference: "G004",
          attendance_limit: null,
          attendance_count: null,
          attendance_inferred: null,
          revision: null
        }
      ]);
    } finally {
      await db.query("rollback");
      db.release();
    }
  } finally {
    await pool.end();
  }
});
