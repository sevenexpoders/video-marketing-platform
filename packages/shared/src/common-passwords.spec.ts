import { describe, expect, it } from 'vitest';
import { newPasswordSchema } from './index.js';

const messagesFor = (password: string) =>
  newPasswordSchema.safeParse(password).error?.issues.map(({ message }) => message) ?? [];

describe('newPasswordSchema', () => {
  it.each([
    '123456789012',
    '1q2w3e4r5t6y',
    'qwertyuiop12',
    'QwertyQwerty',
    'passwordpassword',
    'Password1234',
    'Password-2026!',
    'P@ssw0rd12345',
    '1234password',
    'welcome12345',
    'AdminAdmin123',
    'letmein-letmein',
    'aaaaaaaaaaaa',
    '121212121212',
    'abcabcabcabc',
    'CorrectHorseBatteryStaple',
    'ＰＡＳＳＷＯＲＤ1234',
    // A predictable word decorated with a year, digits or symbols.
    'summer2026!!',
    'Summer2026!!',
    'Winter-2025!',
    '2026Autumn!!',
    'January2026!',
    'Monday123456',
    'Charlie12345!',
    'Football2026',
    'iloveyou2026',
    'Marketing2026!',
    'VideoMarketing!',
    'Company12345',
    'Summ3r2026!!',
    'summer summer 2026',
    'love-love-love',
  ])('rejects the common password %s', (password) => {
    expect(messagesFor(password)).toEqual([
      'This password is too common. Choose one that is harder to guess.',
    ]);
  });

  it.each([
    'violet kettle orbit',
    'mypasswordisabadger',
    'password for grandma',
    'tuesdaylanternfish',
    '493817265049',
    'ありがとうございました元気',
    // Common words next to uncommon ones are fine: no complexity rules.
    'summer lantern orbit',
    'tuesday harbour fish',
    'my video of the lake 2026',
  ])('accepts %s without demanding digits or symbols', (password) => {
    expect(messagesFor(password)).toEqual([]);
  });

  it('needs 12 to 128 characters', () => {
    expect(messagesFor('kettleorbit')).toEqual(['Use at least 12 characters.']);
    expect(messagesFor('kettle-orbit')).toEqual([]);
    const long = 'violet kettle orbit '.repeat(7);
    expect(messagesFor(long.slice(0, 128))).toEqual([]);
    expect(messagesFor(long.slice(0, 129))).toEqual(['Use at most 128 characters.']);
  });

  it('never repeats the password in the error', () => {
    const { error } = newPasswordSchema.safeParse('Password1234');
    expect(JSON.stringify(error?.issues)).not.toContain('Password1234');
  });

  it('answers quickly for hostile input', () => {
    const startedAt = performance.now();
    for (const part of ['pass', 'abc', 'qwer', 'a1', 'love', 'lovely', 'video', 'videos']) {
      newPasswordSchema.safeParse(`${part.repeat(60).slice(0, 127)}é`);
    }
    expect(performance.now() - startedAt).toBeLessThan(100);
  });
});
