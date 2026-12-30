import { describe, expect, it } from 'vitest';
import { displayNameFor, initialsFor } from './user-display';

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
});
