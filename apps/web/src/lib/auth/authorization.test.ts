import { describe, expect, it } from 'vitest';
import { authorize, safeNextPath } from './authorization';

describe('authorize', () => {
  it('requires a session', () => {
    expect(authorize(null, ['CUSTOMER', 'ADMIN'])).toBe('unauthenticated');
  });

  it('allows listed roles and forbids others', () => {
    const customer = { userId: 'u1', role: 'CUSTOMER' as const };
    const admin = { userId: 'u2', role: 'ADMIN' as const };
    expect(authorize(customer, ['CUSTOMER', 'ADMIN'])).toBe('allowed');
    expect(authorize(customer, ['ADMIN'])).toBe('forbidden');
    expect(authorize(admin, ['ADMIN'])).toBe('allowed');
  });
});

describe('safeNextPath', () => {
  it('keeps same-site relative paths', () => {
    expect(safeNextPath('/admin')).toBe('/admin');
    expect(safeNextPath('/dashboard?tab=1')).toBe('/dashboard?tab=1');
  });

  it('rejects open-redirect attempts', () => {
    expect(safeNextPath('https://evil.example')).toBe('/dashboard');
    expect(safeNextPath('//evil.example')).toBe('/dashboard');
    expect(safeNextPath('/\\evil.example')).toBe('/dashboard');
    expect(safeNextPath('/\t/evil.example')).toBe('/dashboard');
    expect(safeNextPath('/\n/evil.example')).toBe('/dashboard');
    expect(safeNextPath('')).toBe('/dashboard');
    expect(safeNextPath(undefined)).toBe('/dashboard');
  });
});
