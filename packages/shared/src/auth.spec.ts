import { describe, expect, it } from 'vitest';
import { loginRequestSchema } from './index.js';

describe('loginRequestSchema', () => {
  it('trims and lower-cases the email but leaves the password alone', () => {
    expect(
      loginRequestSchema.parse({ email: '  User@Example.COM ', password: ' Pass Word ' }),
    ).toEqual({ email: 'user@example.com', password: ' Pass Word ' });
  });

  it('rejects bad emails, unusable passwords and unexpected fields', () => {
    const valid = { email: 'a@b.co', password: 'x' };
    expect(loginRequestSchema.safeParse(valid).success).toBe(true);
    expect(loginRequestSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
    expect(loginRequestSchema.safeParse({ ...valid, password: '' }).success).toBe(false);
    expect(loginRequestSchema.safeParse({ ...valid, password: 'x'.repeat(129) }).success).toBe(
      false,
    );
    expect(loginRequestSchema.safeParse({ ...valid, role: 'ADMIN' }).success).toBe(false);
  });
});
