import { randomUUID } from 'node:crypto';
import type { UserRole } from '@vmp/shared';

export interface FakeUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  passwordHash: string | null;
  emailVerifiedAt: Date | null;
}

interface FakeSession {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
}

type Where = Record<string, unknown> & { OR?: Where[] };

/** Supports equality, `lte` and OR: all that the auth code uses. */
function matches(row: object, { OR, ...fields }: Where): boolean {
  const record = row as Record<string, unknown>;
  return (
    Object.entries(fields).every(([key, wanted]) => {
      const actual = record[key];
      if (typeof wanted === 'object' && wanted !== null && 'lte' in wanted) {
        return (actual as Date) <= (wanted.lte as Date);
      }
      return actual === wanted;
    }) &&
    (OR === undefined || OR.some((where) => matches(row, where)))
  );
}

/** In-memory stand-in for the parts of PrismaService that authentication uses. */
export class FakePrisma {
  readonly users: FakeUser[] = [];
  sessions: FakeSession[] = [];

  addUser(values: Partial<FakeUser> & Pick<FakeUser, 'email'>): FakeUser {
    const user: FakeUser = {
      id: randomUUID(),
      name: null,
      role: 'CUSTOMER',
      passwordHash: null,
      emailVerifiedAt: new Date(),
      ...values,
    };
    this.users.push(user);
    return user;
  }

  readonly user = {
    findUnique: vi.fn(
      async ({ where }: { where: Where }) =>
        this.users.find((user) => matches(user, where)) ?? null,
    ),
    updateMany: async ({ where, data }: { where: Where; data: Partial<FakeUser> }) => {
      const found = this.users.filter((user) => matches(user, where));
      for (const user of found) Object.assign(user, data);
      return { count: found.length };
    },
  };

  readonly session = {
    findUnique: async ({ where }: { where: Where }) => {
      const session = this.sessions.find((row) => matches(row, where));
      if (!session) return null;
      const user = this.users.find(({ id }) => id === session.userId);
      if (!user) return null;
      const { id, email, name, role } = user;
      return { ...session, user: { id, email, name, role } };
    },
    create: async ({ data }: { data: Omit<FakeSession, 'id'> }) => {
      const session = { id: randomUUID(), ...data };
      this.sessions.push(session);
      return session;
    },
    updateMany: async ({ where, data }: { where: Where; data: Partial<FakeSession> }) => {
      const found = this.sessions.filter((row) => matches(row, where));
      for (const row of found) Object.assign(row, data);
      return { count: found.length };
    },
    deleteMany: async ({ where }: { where: Where }) => {
      const before = this.sessions.length;
      this.sessions = this.sessions.filter((row) => !matches(row, where));
      return { count: before - this.sessions.length };
    },
  };

  $queryRaw = async () => [];
  $transaction = (operations: Promise<unknown>[]) => Promise.all(operations);
  $disconnect = async () => {};
}
