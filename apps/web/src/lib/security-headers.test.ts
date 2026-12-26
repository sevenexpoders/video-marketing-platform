import { describe, expect, it } from 'vitest';
import { accountPageMetadata } from '@/app/(auth)/account-page-metadata';
import {
  ACCOUNT_REFERRER_POLICY,
  accountContentSecurityPolicy,
  accountPageHeaders,
  isAccountPage,
} from './security-headers';

describe('isAccountPage', () => {
  it('matches the account pages only', () => {
    for (const path of ['/login', '/register', '/verify-email', '/reset-password/']) {
      expect(isAccountPage(path)).toBe(true);
    }
    for (const path of ['/', '/dashboard', '/registered', '/login/x']) {
      expect(isAccountPage(path)).toBe(false);
    }
  });
});

describe('accountPageHeaders', () => {
  const header = (development: boolean, key: string) =>
    accountPageHeaders(development).find((entry) => entry.key === key)?.value;

  it('sends no referrer to other sites and allows no caching', () => {
    for (const development of [false, true]) {
      expect(header(development, 'Referrer-Policy')).toBe('same-origin');
      expect(header(development, 'Cache-Control')).toMatch(/no-store/);
    }
  });

  // `no-referrer` makes browsers send `Origin: null` with plain form posts,
  // which the Server Action origin checks rightly refuse: the forms break.
  it('never uses no-referrer, in the header or the meta tag', () => {
    expect(ACCOUNT_REFERRER_POLICY).toBe('same-origin');
    expect(accountPageMetadata('Sign in').referrer).toBe(ACCOUNT_REFERRER_POLICY);
    for (const development of [false, true]) {
      expect(header(development, 'Referrer-Policy')).not.toBe('no-referrer');
    }
  });

  it('allows scripts and connections to this site only', () => {
    const policy = accountContentSecurityPolicy(false);
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self' 'unsafe-inline'");
    expect(policy).toContain("connect-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).not.toMatch(/unsafe-eval|https?:|\*/);
  });

  it('relaxes only what development reloading needs', () => {
    const policy = accountContentSecurityPolicy(true);
    expect(policy).toContain("'unsafe-eval'");
    expect(policy).toContain('ws:');
    expect(policy).not.toMatch(/https?:|\*/);
  });
});
