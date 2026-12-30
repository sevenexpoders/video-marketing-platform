import { z } from 'zod';

/**
 * Project contract between the web app's server and the API. A project
 * always belongs to the signed-in user: no request ever names an owner, and
 * no response reveals one.
 */

/** Most projects one person can have at a time. */
export const PROJECT_LIMIT_PER_USER = 100;

/** Projects per page when listing. */
export const PROJECT_PAGE_SIZE = { default: 20, max: 50 } as const;

/** Same column width as the database (VARCHAR(120)). */
export const PROJECT_NAME_MAX_LENGTH = 120;

/**
 * The flags of England, Scotland and Wales: the only emoji written with tag
 * characters (U+E0020-E007F), which are invisible anywhere else.
 */
const UK_NATION_FLAGS =
  /\u{1F3F4}\u{E0067}\u{E0062}(?:\u{E0065}\u{E006E}\u{E0067}|\u{E0073}\u{E0063}\u{E0074}|\u{E0077}\u{E006C}\u{E0073})\u{E007F}/gu;

/** Controls, unpaired surrogates, private use, line and paragraph separators. */
const NOT_ALLOWED = /[\p{Cc}\p{Cs}\p{Co}\p{Zl}\p{Zp}]/u;

/**
 * Invisible formatting characters (Unicode category Cf: bidirectional
 * embeddings, overrides, isolates and marks, zero-width space, word joiner,
 * byte order mark, soft hyphen, tags...), except the zero-width non-joiner and
 * joiner that Persian, Indic scripts and emoji need. Also characters that are
 * letters or symbols on paper but draw nothing: the combining grapheme joiner,
 * the Hangul fillers and the blank Braille pattern.
 */
const INVISIBLE = /(?![\u200C\u200D])\p{Cf}|[\u034F\u115F\u1160\u3164\uFFA0\u2800]/u;

/** Something to see: a letter, digit, symbol or punctuation mark of any script. */
const VISIBLE = /[\p{L}\p{N}\p{S}\p{P}]/u;

/**
 * NFC-normalized, trimmed, 1 to 120 characters (UTF-16 code units, never more
 * than the column's 120), without control, private-use or invisible formatting
 * characters, and with something visible in it. Any script and emoji are fine.
 * The database checks a fixed subset of these rules (see the projects migration).
 */
export const projectNameSchema = z
  .string()
  .normalize('NFC')
  .trim()
  .min(1, { error: 'Enter a project name.', abort: true })
  .max(PROJECT_NAME_MAX_LENGTH, {
    error: `Use at most ${PROJECT_NAME_MAX_LENGTH} characters.`,
    abort: true,
  })
  .refine((name) => !NOT_ALLOWED.test(name), {
    error: 'Contains characters that are not allowed.',
    abort: true,
  })
  .refine((name) => !INVISIBLE.test(name.replace(UK_NATION_FLAGS, '')), {
    error: 'Remove invisible or formatting characters.',
    abort: true,
  })
  .refine((name) => VISIBLE.test(name), {
    error: 'Use at least one letter, number or symbol.',
  });

export const projectIdSchema = z.uuid();

/** A position in the list, as the API handed it out. Its content is the API's business. */
export const projectCursorSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/);

export const createProjectRequestSchema = z.strictObject({ name: projectNameSchema });
export type CreateProjectRequest = z.infer<typeof createProjectRequestSchema>;

export const renameProjectRequestSchema = z.strictObject({ name: projectNameSchema });
export type RenameProjectRequest = z.infer<typeof renameProjectRequestSchema>;

export const projectParamsSchema = z.strictObject({ id: projectIdSchema });
export type ProjectParams = z.infer<typeof projectParamsSchema>;

/** Query of GET /projects. Values arrive as text. */
export const listProjectsQuerySchema = z.strictObject({
  cursor: projectCursorSchema.optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PROJECT_PAGE_SIZE.max)
    .default(PROJECT_PAGE_SIZE.default),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

/** A project as the API returns it. */
export const projectSchema = z.object({
  id: projectIdSchema,
  name: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Project = z.infer<typeof projectSchema>;

/** One page of projects, newest first. `nextCursor` is null on the last page. */
export const projectListSchema = z.object({
  items: z.array(projectSchema),
  nextCursor: projectCursorSchema.nullable(),
});
export type ProjectList = z.infer<typeof projectListSchema>;
