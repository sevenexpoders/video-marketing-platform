import type { IncomingMessage, ServerResponse } from 'node:http';
import { requestIdFor } from './logging.module.js';

function call(header: string | undefined) {
  const setHeader = vi.fn();
  const req = { headers: header === undefined ? {} : { 'x-request-id': header } };
  const id = requestIdFor(req as IncomingMessage, { setHeader } as unknown as ServerResponse);
  return { id, setHeader };
}

describe('requestIdFor', () => {
  it('reuses a well-formed incoming request id', () => {
    const { id, setHeader } = call('abc-123');
    expect(id).toBe('abc-123');
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'abc-123');
  });

  it('generates a UUID when the header is missing or malformed', () => {
    const uuid = /^[0-9a-f-]{36}$/;
    expect(call(undefined).id).toMatch(uuid);
    expect(call('bad id with spaces <script>').id).toMatch(uuid);
    expect(call('x'.repeat(65)).id).toMatch(uuid);
  });
});
