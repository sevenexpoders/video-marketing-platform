import { describe, expect, it } from 'vitest';
import {
  createProjectRequestSchema,
  listProjectsQuerySchema,
  PROJECT_PAGE_SIZE,
  projectListSchema,
  projectNameSchema,
  projectParamsSchema,
  renameProjectRequestSchema,
} from './index.js';
import { MULTILINGUAL_NAMES, REFUSED_NAMES } from './testing/project-names.js';

describe('projectNameSchema', () => {
  it('trims and keeps ordinary text, including accents and emoji', () => {
    expect(projectNameSchema.parse('  Spring launch  ')).toBe('Spring launch');
    expect(projectNameSchema.parse('Café tour 🎬')).toBe('Café tour 🎬');
  });

  it('rejects empty, blank, too long and control characters', () => {
    expect(projectNameSchema.safeParse('').success).toBe(false);
    expect(projectNameSchema.safeParse('   ').success).toBe(false);
    expect(projectNameSchema.safeParse('x'.repeat(120)).success).toBe(true);
    expect(projectNameSchema.safeParse('x'.repeat(121)).success).toBe(false);
    expect(projectNameSchema.safeParse('Line\nbreak').success).toBe(false);
    expect(projectNameSchema.safeParse('Tab\there').success).toBe(false);
    expect(projectNameSchema.safeParse('Null\u0000byte').success).toBe(false);
    expect(projectNameSchema.safeParse(42).success).toBe(false);
  });

  it('says what is wrong in words for people', () => {
    expect(projectNameSchema.safeParse(' ').error?.issues[0]?.message).toBe(
      'Enter a project name.',
    );
    expect(projectNameSchema.safeParse('x'.repeat(121)).error?.issues[0]?.message).toBe(
      'Use at most 120 characters.',
    );
  });
});

describe('projectNameSchema across scripts', () => {
  it.each(MULTILINGUAL_NAMES)('keeps %s', (name) => {
    expect(projectNameSchema.parse(name)).toBe(name);
  });

  it.each(REFUSED_NAMES)('refuses %j (%s)', (name) => {
    expect(projectNameSchema.safeParse(name).success).toBe(false);
  });

  it('normalizes to NFC before counting', () => {
    const decomposed = 'Cafe\u0301';
    expect(projectNameSchema.parse(decomposed)).toBe('Café');
    // 240 UTF-16 code units as typed, 120 once composed.
    expect(projectNameSchema.parse('e\u0301'.repeat(120))).toBe('é'.repeat(120));
  });

  it('trims a leading byte order mark like any other space', () => {
    expect(projectNameSchema.parse('\uFEFFLaunch')).toBe('Launch');
  });

  it('says what is wrong', () => {
    const message = (name: string) => projectNameSchema.safeParse(name).error?.issues[0]?.message;
    expect(message('a\u202Eb')).toBe('Remove invisible or formatting characters.');
    expect(message('\u3164')).toBe('Remove invisible or formatting characters.');
    expect(message('a\uE000')).toBe('Contains characters that are not allowed.');
    expect(message('\u200D')).toBe('Use at least one letter, number or symbol.');
  });
});

describe('project requests', () => {
  it('accept only a name: never an owner or other fields', () => {
    for (const schema of [createProjectRequestSchema, renameProjectRequestSchema]) {
      expect(schema.parse({ name: ' Demo ' })).toEqual({ name: 'Demo' });
      expect(schema.safeParse({}).success).toBe(false);
      expect(schema.safeParse({ name: 'Demo', userId: crypto.randomUUID() }).success).toBe(false);
      expect(schema.safeParse({ name: 'Demo', id: crypto.randomUUID() }).success).toBe(false);
    }
  });

  it('take only a well-formed UUID as the project id', () => {
    const id = crypto.randomUUID();
    expect(projectParamsSchema.parse({ id })).toEqual({ id });
    for (const bad of ['', '123', 'not-a-uuid', `${id}x`, "1' OR '1'='1"]) {
      expect(projectParamsSchema.safeParse({ id: bad }).success).toBe(false);
    }
  });
});

describe('listProjectsQuerySchema', () => {
  it('defaults the page size and reads numbers from text', () => {
    expect(listProjectsQuerySchema.parse({})).toEqual({ limit: PROJECT_PAGE_SIZE.default });
    expect(listProjectsQuerySchema.parse({ limit: '5', cursor: 'abc_DEF-1' })).toEqual({
      limit: 5,
      cursor: 'abc_DEF-1',
    });
  });

  it('rejects bad limits, malformed cursors and unknown parameters', () => {
    for (const limit of ['0', '51', '-1', '2.5', 'ten']) {
      expect(listProjectsQuerySchema.safeParse({ limit }).success).toBe(false);
    }
    for (const cursor of ['', 'has space', 'a+b/c=', 'x'.repeat(201)]) {
      expect(listProjectsQuerySchema.safeParse({ cursor }).success).toBe(false);
    }
    expect(listProjectsQuerySchema.safeParse({ userId: 'someone' }).success).toBe(false);
  });
});

describe('projectListSchema', () => {
  it('parses a page of projects', () => {
    const page = {
      items: [
        {
          id: crypto.randomUUID(),
          name: 'Demo',
          createdAt: '2027-01-02T03:04:05.000Z',
          updatedAt: '2027-01-02T03:04:05.000Z',
        },
      ],
      nextCursor: null,
    };
    expect(projectListSchema.parse(page)).toEqual(page);
  });
});
