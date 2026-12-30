import { describe, expect, it } from 'vitest';
import { displayNameFor, formatSessionEnd, initialsFor } from './user-display';

describe('user display helpers', () => {
  it('takes initials from the first and last name, else the email address', () => {
    expect(initialsFor('Ada Lovelace', 'ada@example.test')).toBe('AL');
    expect(initialsFor('  Ada  Byron  Lovelace ', 'ada@example.test')).toBe('AL');
    expect(initialsFor('ada', 'x@example.test')).toBe('A');
    expect(initialsFor(null, 'grace@example.test')).toBe('G');
    expect(initialsFor('   ', 'grace@example.test')).toBe('G');
  });

  it('greets by name, else by the part of the address before the @', () => {
    expect(displayNameFor('Ada', 'ada@example.test')).toBe('Ada');
    expect(displayNameFor(null, 'grace.hopper@example.test')).toBe('grace.hopper');
    expect(displayNameFor(' ', 'grace@example.test')).toBe('grace');
  });

  it('formats the session end in UTC', () => {
    expect(formatSessionEnd('2027-01-12T14:30:00.000Z')).toBe('12 January 2027 at 14:30');
  });
});
