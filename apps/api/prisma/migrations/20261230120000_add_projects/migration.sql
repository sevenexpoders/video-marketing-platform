-- Adds video projects. Additive only: no existing table, column or row changes.
-- Generated offline with prisma migrate diff (schema to schema), plus three
-- hand-written check constraints at the end.
-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "projects_user_id_created_at_id_idx" ON "projects"("user_id", "created_at", "id");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddCheckConstraint (written by hand: Prisma schemas cannot express it)
-- The API trims names and rejects blank ones; this keeps the database honest too.
ALTER TABLE "projects" ADD CONSTRAINT "projects_name_not_blank" CHECK (btrim("name") <> '');

-- AddCheckConstraint (written by hand): a fixed list of characters the API
-- never accepts in names (packages/shared/src/projects.ts): C0 and C1 controls,
-- soft hyphen, combining grapheme joiner, Arabic letter mark, Hangul fillers,
-- Mongolian vowel separator, zero-width space, directional marks, line and
-- paragraph separators, directional embeddings, overrides and isolates, word
-- joiner and invisible operators, blank Braille, byte order mark, interlinear
-- annotation, private use. A subset of the API's rules, so the database never
-- refuses a name the API accepted (apps/api/src/projects/project-name-database.spec.ts).
-- An E'' string, so it means the same whatever standard_conforming_strings is.
ALTER TABLE "projects" ADD CONSTRAINT "projects_name_allowed_characters" CHECK ("name" !~ E'[\\u0001-\\u001F\\u007F-\\u009F\\u00AD\\u034F\\u061C\\u115F\\u1160\\u180E\\u200B\\u200E\\u200F\\u2028-\\u202E\\u2060-\\u2064\\u2066-\\u206F\\u2800\\u3164\\uE000-\\uF8FF\\uFEFF\\uFFA0\\uFFF9-\\uFFFB\\U000F0000-\\U000FFFFD\\U00100000-\\U0010FFFD]');

-- AddCheckConstraint (written by hand): names are stored NFC-normalized, as
-- the API sends them. Needs a UTF8 database (PostgreSQL 13 or later).
ALTER TABLE "projects" ADD CONSTRAINT "projects_name_nfc" CHECK ("name" IS NFC NORMALIZED);
