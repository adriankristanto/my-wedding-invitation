import {
  guestLanguages,
  isGuestLanguage,
  type GuestLanguage
} from "@my-wedding-invitation/shared/languages";
import { open, link, unlink, readFile, lstat } from "node:fs/promises";
import { dirname } from "node:path";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";

export class AdminError extends Error {}
export type Guest = { reference: string; name: string; seat_limit: number };
export type GuestInput = Guest & { default_language?: GuestLanguage };
export type Invitation = Guest & { url: string };

export function reference(value: string) {
  const ref = value.trim();
  if (!/^G[0-9]{3,}$/.test(ref))
    throw new AdminError("Expected a reference such as G001");
  return ref;
}
export function guest(
  ref: string,
  name: string,
  seats: string,
  language?: string
): GuestInput {
  name = name.trim();
  if (
    !name ||
    Array.from(name).length > 200 ||
    /\p{Cc}/u.test(name) ||
    name.includes("\uFFFD")
  )
    throw new AdminError(
      "Name must be 1–200 characters without control characters"
    );
  if (!/^(?:[1-9]|1[0-9]|20)$/.test(seats.trim()))
    throw new AdminError("Seat limit must be an integer from 1 to 20");
  const entry = { reference: reference(ref), name, seat_limit: Number(seats) };
  const code = language?.trim();
  if (!code) return entry;
  if (!isGuestLanguage(code))
    throw new AdminError(
      "Expected default_language to be one of " + guestLanguages.join(", ")
    );
  return { ...entry, default_language: code };
}

export async function readGuests(path: string) {
  const input = await readFile(path, "utf8");
  let rows: string[][];
  try {
    rows = parse(input, { bom: true, skip_empty_lines: true, trim: true });
  } catch {
    throw new AdminError("Malformed CSV. Check quoting and column counts");
  }
  const header = rows.shift() ?? [];
  const columns = ["reference", "name", "seat_limit"];
  if (header.length === 4) columns.push("default_language");
  if (
    !rows.length ||
    header.length !== columns.length ||
    columns.some((column, index) => header[index] !== column)
  )
    throw new AdminError(
      "Expected reference,name,seat_limit with optional default_language and at least one guest"
    );
  const seen = new Set<string>();
  return rows.map(([ref, name, seats, language], i) => {
    try {
      const entry = guest(ref!, name!, seats!, language);
      if (seen.has(entry.reference))
        throw new AdminError("Duplicate reference " + entry.reference);
      seen.add(entry.reference);
      return entry;
    } catch (err) {
      if (err instanceof AdminError)
        throw new AdminError("Record " + (i + 2) + ": " + err.message);
      throw err;
    }
  });
}

export function csv(rows: object[], columns: string[]) {
  return stringify(rows, { columns, header: true, escape_formulas: true });
}

// Write a private file in the destination directory before committing. A
// hard link publishes the complete file without overwriting an existing one.
export async function stageFile(path: string, data: string) {
  const pending = path + ".pending";
  if (
    await lstat(path).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "ENOENT") throw e;
      return null;
    })
  )
    throw new AdminError("Output already exists");
  const file = await open(pending, "wx", 0o600);
  try {
    try {
      await file.writeFile(data);
      await file.sync();
    } finally {
      await file.close();
    }
    await syncDirectory(path);
  } catch (err) {
    await unlink(pending).catch(() => {});
    throw err;
  }
  return {
    discard: () => unlink(pending),
    async publish() {
      await link(pending, path);
      await syncDirectory(path);
      await unlink(pending);
    }
  };
}
async function syncDirectory(path: string) {
  const dir = await open(dirname(path), "r");
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}
