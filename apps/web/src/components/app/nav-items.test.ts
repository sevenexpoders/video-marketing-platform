import { describe, expect, it } from 'vitest';
import { PROTECTED_PREFIXES } from '@/lib/auth/constants';
import { ADMIN_NAV, APP_AREAS, CUSTOMER_NAV, isNavItemActive } from './nav-items';

const item = (label: string) => {
  const found = [...CUSTOMER_NAV, ...ADMIN_NAV].find((entry) => entry.label === label);
  if (!found) throw new Error(`no nav item ${label}`);
  return found;
};

describe('app navigation', () => {
  it('keeps every customer link inside the protected customer area', () => {
    for (const entry of CUSTOMER_NAV) {
      if (entry.href)
        expect(entry.href === '/dashboard' || entry.href.startsWith('/dashboard/')).toBe(true);
    }
  });

  it('keeps admin links in the admin area, apart from the public status page', () => {
    for (const entry of ADMIN_NAV) {
      if (!entry.href || entry.href === '/status') continue;
      expect(entry.href === '/admin' || entry.href.startsWith('/admin/')).toBe(true);
    }
  });

  it('leaves sections that do not exist yet without a link', () => {
    for (const label of ['Brand kit', 'Credits', 'Users', 'Jobs']) {
      expect(item(label).href).toBeUndefined();
    }
  });

  it('has an area home under each protected prefix', () => {
    expect(PROTECTED_PREFIXES).toContain(APP_AREAS.customer.home);
    expect(PROTECTED_PREFIXES).toContain(APP_AREAS.admin.home);
  });

  it('marks the current page, and the overview only on itself', () => {
    const overview = CUSTOMER_NAV[0]!;
    expect(isNavItemActive(overview, '/dashboard')).toBe(true);
    expect(isNavItemActive(overview, '/dashboard/projects')).toBe(false);

    const projects = item('Projects');
    expect(isNavItemActive(projects, '/dashboard/projects')).toBe(true);
    expect(isNavItemActive(projects, '/dashboard/projects/123')).toBe(true);
    expect(isNavItemActive(projects, '/dashboard/projectsx')).toBe(false);
    expect(isNavItemActive(projects, '/dashboard')).toBe(false);
    expect(isNavItemActive(projects, null)).toBe(false);

    expect(isNavItemActive(item('Brand kit'), '/dashboard')).toBe(false);
  });
});
