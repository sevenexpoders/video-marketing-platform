import { describe, expect, it } from 'vitest';
import { isProtectedPath, signInRedirectFor } from './route-access';

describe('isProtectedPath', () => {
  it('matches protected areas and their sub-paths only', () => {
    expect(isProtectedPath('/dashboard')).toBe(true);
    expect(isProtectedPath('/dashboard/projects')).toBe(true);
    expect(isProtectedPath('/admin')).toBe(true);
    expect(isProtectedPath('/administrator')).toBe(false);
    expect(isProtectedPath('/')).toBe(false);
    expect(isProtectedPath('/login')).toBe(false);
  });
});

describe('signInRedirectFor', () => {
  const base = { search: '', hasSessionCookie: false, devPreview: false };

  it('sends anonymous visitors of protected paths to sign-in', () => {
    expect(signInRedirectFor({ ...base, pathname: '/admin', search: '?tab=jobs' })).toBe(
      '/login?next=%2Fadmin%3Ftab%3Djobs',
    );
  });

  it('lets public paths, session holders and dev preview through', () => {
    expect(signInRedirectFor({ ...base, pathname: '/' })).toBeNull();
    expect(
      signInRedirectFor({ ...base, pathname: '/dashboard', hasSessionCookie: true }),
    ).toBeNull();
    expect(signInRedirectFor({ ...base, pathname: '/dashboard', devPreview: true })).toBeNull();
  });
});
