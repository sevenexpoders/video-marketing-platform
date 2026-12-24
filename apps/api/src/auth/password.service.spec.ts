import { hash } from '@node-rs/argon2';
import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const passwords = new PasswordService();
  beforeAll(() => passwords.onModuleInit());

  it('makes salted Argon2id hashes with the chosen cost', async () => {
    const [first, second] = await Promise.all([passwords.hash('secret'), passwords.hash('secret')]);
    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(first).not.toBe(second);
    expect(first.length).toBeLessThanOrEqual(255);
    expect(passwords.needsRehash(first)).toBe(false);
  });

  it('accepts only the right password', async () => {
    const stored = await passwords.hash('correct horse');
    await expect(passwords.verify(stored, 'correct horse')).resolves.toBe(true);
    await expect(passwords.verify(stored, 'Correct horse')).resolves.toBe(false);
  });

  it('treats different encodings of the same characters as equal', async () => {
    const stored = await passwords.hash('caf\u00e9');
    await expect(passwords.verify(stored, 'cafe\u0301')).resolves.toBe(true);
  });

  it('never accepts a password when there is no stored hash', async () => {
    await expect(passwords.verify(null, 'anything')).resolves.toBe(false);
  });

  it('asks for a new hash when the cost settings changed', async () => {
    const weak = await hash('secret', { memoryCost: 8_192, timeCost: 1, parallelism: 1 });
    expect(passwords.needsRehash(weak)).toBe(true);
  });
});
