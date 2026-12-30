import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { projectNameSchema } from '@vmp/shared';

/**
 * The database's own check on project names must be a subset of the API's:
 * otherwise a name the API accepted would fail on insert with a 500. Reads the
 * character list from the projects migration and tries every code point in it
 * against the shared schema.
 */
const MIGRATIONS = join(import.meta.dirname, '../../prisma/migrations');
const migration = readdirSync(MIGRATIONS).find((dir) => dir.endsWith('_add_projects'));
const sql = readFileSync(join(MIGRATIONS, migration ?? 'missing', 'migration.sql'), 'utf8');

/** The bracket expression of projects_name_allowed_characters, as PostgreSQL reads it. */
function databaseCharacterClass(): RegExp {
  const match = /"projects_name_allowed_characters" CHECK \("name" !~ E'(\[[^']+\])'\)/.exec(sql);
  if (!match?.[1]) throw new Error('projects_name_allowed_characters not found in the migration');
  // E'' turns \\ into \; then \uXXXX and \UXXXXXXXX are PostgreSQL regex escapes.
  const pattern = match[1]
    .replaceAll('\\\\', '\\')
    .replace(/\\U([0-9A-F]{8})|\\u([0-9A-F]{4})/g, (_, long: string, short: string) => {
      return `\\u{${(long ?? short).replace(/^0+(?=.)/, '')}}`;
    });
  if (/\\(?!u\{)/.test(pattern)) throw new Error(`Unexpected escape in ${pattern}`);
  return new RegExp(pattern, 'u');
}

const isSurrogate = (codePoint: number) => codePoint >= 0xd800 && codePoint <= 0xdfff;

describe('the database check on project names', () => {
  const forbidden = databaseCharacterClass();
  const matched: number[] = [];
  for (let codePoint = 1; codePoint <= 0x10ffff; codePoint++) {
    if (!isSurrogate(codePoint) && forbidden.test(String.fromCodePoint(codePoint))) {
      matched.push(codePoint);
    }
  }

  it('covers the characters it is meant to', () => {
    for (const codePoint of [0x01, 0x0a, 0x7f, 0x85, 0xad, 0x061c, 0x200b, 0x202e, 0x2066]) {
      expect(matched).toContain(codePoint);
    }
    for (const codePoint of [0x3164, 0xfeff, 0xe000, 0xf0000, 0x10fffd]) {
      expect(matched).toContain(codePoint);
    }
  });

  it('spares the joiners, letters, emoji and tag characters the API allows', () => {
    for (const codePoint of [0x20, 0x41, 0xe9, 0x200c, 0x200d, 0x3000, 0xfe0f, 0x1f3f4, 0xe0067]) {
      expect(matched).not.toContain(codePoint);
    }
  });

  it('refuses only what the shared schema refuses too', () => {
    const acceptedByApi = matched.filter(
      (codePoint) => projectNameSchema.safeParse(`a${String.fromCodePoint(codePoint)}b`).success,
    );
    expect(acceptedByApi.map((c) => `U+${c.toString(16).toUpperCase()}`)).toEqual([]);
    expect(matched.length).toBeGreaterThan(130_000);
  });

  it('keeps the other name constraints', () => {
    expect(sql).toContain(`"projects_name_not_blank" CHECK (btrim("name") <> '')`);
    expect(sql).toContain(`"projects_name_nfc" CHECK ("name" IS NFC NORMALIZED)`);
  });
});
