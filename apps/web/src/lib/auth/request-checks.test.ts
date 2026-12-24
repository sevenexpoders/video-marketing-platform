import { describe, expect, it } from 'vitest';
import { clientIp } from './client-ip';
import { isTrustedOrigin } from './origin';

describe('isTrustedOrigin', () => {
  const app = 'https://app.example.com';

  it('accepts only the exact origin of the web app', () => {
    expect(isTrustedOrigin('https://app.example.com', app)).toBe(true);
    for (const origin of [
      null,
      '',
      'null',
      'https://evil.example',
      'http://app.example.com',
      'https://app.example.com:8443',
      'https://app.example.com.evil.example',
      'https://other.example.com',
    ]) {
      expect(isTrustedOrigin(origin, app)).toBe(false);
    }
  });
});

describe('clientIp', () => {
  it('ignores the header without a trusted proxy', () => {
    expect(clientIp('203.0.113.7', 0)).toBeUndefined();
    expect(clientIp(null, 1)).toBeUndefined();
  });

  it('uses the entry our proxy added, not what the visitor claims', () => {
    expect(clientIp('203.0.113.7', 1)).toBe('203.0.113.7');
    expect(clientIp('1.1.1.1, 203.0.113.7', 1)).toBe('203.0.113.7');
    expect(clientIp('1.1.1.1, 2001:db8::7, 10.0.0.2', 2)).toBe('2001:db8::7');
  });

  it('rejects entries that are not addresses, or too few entries', () => {
    expect(clientIp('evil', 1)).toBeUndefined();
    expect(clientIp('203.0.113.7', 2)).toBeUndefined();
  });
});
