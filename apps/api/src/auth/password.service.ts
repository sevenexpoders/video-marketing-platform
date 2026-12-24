import { randomBytes } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { hash, parseOptions, verify } from '@node-rs/argon2';

/** Argon2id (the library's default algorithm) with OWASP's recommended cost. */
const COST = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/**
 * Hashes and checks passwords. Hashing runs on Node's worker threads, so it
 * does not block other requests and at most a few hashes run at once.
 */
@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = '';

  async onModuleInit(): Promise<void> {
    this.dummyHash = await this.hash(randomBytes(32).toString('base64url'));
  }

  hash(password: string): Promise<string> {
    return hash(normalize(password), COST);
  }

  /**
   * Checks a password. With no stored hash (unknown email) it does the same
   * work against a dummy hash and returns false, so timing does not reveal
   * which emails have an account.
   */
  async verify(storedHash: string | null, password: string): Promise<boolean> {
    const matches = await verify(storedHash ?? this.dummyHash, normalize(password));
    return storedHash !== null && matches;
  }

  /** True when the hash was made with other cost settings than today's. */
  needsRehash(storedHash: string): boolean {
    const used = parseOptions(storedHash);
    return (
      !storedHash.startsWith('$argon2id$') ||
      used.memoryCost !== COST.memoryCost ||
      used.timeCost !== COST.timeCost ||
      used.parallelism !== COST.parallelism
    );
  }
}

/** The same characters can be encoded in several ways, depending on the keyboard. */
function normalize(password: string): string {
  return password.normalize('NFKC');
}
