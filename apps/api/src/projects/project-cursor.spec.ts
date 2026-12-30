import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decodeProjectCursor, encodeProjectCursor } from './project-cursor.js';

describe('project cursors', () => {
  it('round-trip the creation time to the millisecond and the id', () => {
    const position = { createdAt: new Date('2027-01-02T03:04:05.678Z'), id: randomUUID() };
    const cursor = encodeProjectCursor(position);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeProjectCursor(cursor)).toEqual(position);
  });

  it('refuse anything the API did not hand out', () => {
    const encode = (text: string) => Buffer.from(text, 'utf8').toString('base64url');
    const id = randomUUID();
    for (const cursor of [
      '',
      'not base64!',
      encode('garbage'),
      encode(`2027-01-02T03:04:05.678Z|not-a-uuid`),
      encode(`2027-13-45T03:04:05.678Z|${id}`),
      encode(`2027-01-02|${id}`),
      encode(`2027-01-02T03:04:05.678Z|${id}|extra`),
      encode(`|${id}`),
      encode(`2027-01-02T03:04:05.678Z|`),
      'x'.repeat(201),
    ]) {
      expect(decodeProjectCursor(cursor)).toBeNull();
    }
  });
});
