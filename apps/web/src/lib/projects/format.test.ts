import { describe, expect, it } from 'vitest';
import {
  formatProjectDate,
  formatProjectDateTime,
  projectHref,
  projectsPageHref,
  wasUpdated,
} from './format';

describe('project formatting', () => {
  it('shows dates and times in UTC, whatever the server time zone', () => {
    expect(formatProjectDate('2027-01-12T23:30:00.000Z')).toBe('12 January 2027');
    expect(formatProjectDateTime('2027-01-12T09:05:00.000Z')).toBe('12 January 2027 at 09:05 UTC');
    expect(formatProjectDateTime('2027-01-12T00:00:00.000Z')).toBe('12 January 2027 at 00:00 UTC');
  });

  it('knows whether a project changed after it was created', () => {
    const createdAt = '2027-01-12T09:05:00.000Z';
    expect(wasUpdated({ createdAt, updatedAt: createdAt })).toBe(false);
    expect(wasUpdated({ createdAt, updatedAt: '2027-01-12T09:05:00.001Z' })).toBe(true);
  });

  it('builds links to list pages and projects', () => {
    expect(projectsPageHref()).toBe('/dashboard/projects');
    expect(projectsPageHref(null)).toBe('/dashboard/projects');
    expect(projectsPageHref('abc_DEF-1')).toBe('/dashboard/projects?cursor=abc_DEF-1');
    expect(projectHref('6f1c2f8e-3b1a-4c55-9a39-0d2b8a8f4e11')).toBe(
      '/dashboard/projects/6f1c2f8e-3b1a-4c55-9a39-0d2b8a8f4e11',
    );
  });
});
