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

interface FakeAuthToken {
  id: string;
  userId: string;
  type: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
}

type Where = Record<string, unknown> & { OR?: Where[] };

/** Supports equality, `lte`, `gt` and OR: all that the auth code uses. */
function matches(row: object, { OR, ...fields }: Where): boolean {
  const record = row as Record<string, unknown>;
  return (
    Object.entries(fields).every(([key, wanted]) => {
      const actual = record[key];
      if (typeof wanted === 'object' && wanted !== null && 'lte' in wanted) {
        return (actual as Date) <= (wanted.lte as Date);
      }
      if (typeof wanted === 'object' && wanted !== null && 'gt' in wanted) {
        return (actual as Date) > (wanted.gt as Date);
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
  authTokens: FakeAuthToken[] = [];
  private lastTransaction: Promise<unknown> = Promise.resolve();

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
    createMany: async ({ data }: { data: (Partial<FakeUser> & Pick<FakeUser, 'email'>)[] }) => {
      const added = data.filter(({ email }) => !this.users.some((user) => user.email === email));
      for (const values of added) this.addUser({ emailVerifiedAt: null, ...values });
      return { count: added.length };
    },
    updateMany: async ({ where, data }: { where: Where; data: Partial<FakeUser> }) => {
      const found = this.users.filter((user) => matches(user, where));
      for (const user of found) Object.assign(user, data);
      return { count: found.length };
    },
  };

  readonly authToken = {
    findUnique: async ({ where }: { where: Where }) => {
      const row = this.authTokens.find((token) => matches(token, where));
      const user = this.users.find(({ id }) => id === row?.userId);
      return row && user ? { ...row, user: { ...user } } : null;
    },
    create: async ({ data }: { data: Omit<FakeAuthToken, 'id'> }) => {
      const row = { id: randomUUID(), ...data };
      this.authTokens.push(row);
      return row;
    },
    deleteMany: async ({ where }: { where: Where }) => {
      const before = this.authTokens.length;
      this.authTokens = this.authTokens.filter((row) => !matches(row, where));
      return { count: before - this.authTokens.length };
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

  /** Answers lockUser(), the only raw query of the auth code. */
  $queryRaw = async (_query: TemplateStringsArray, userId?: unknown) =>
    this.users.filter(({ id }) => id === userId).map((user) => ({ ...user }));

  /** One at a time, undoing everything when it fails. */
  $transaction = <T>(work: (tx: FakePrisma) => Promise<T>): Promise<T> => {
    const result = this.lastTransaction.then(async () => {
      const { sessions, authTokens } = this;
      const users = this.users.map((user) => ({ ...user }));
      try {
        return await work(this);
      } catch (error) {
        Object.assign(this, { sessions, authTokens });
        this.users.forEach((user, index) => Object.assign(user, users[index]));
        throw error;
      }
    });
    this.lastTransaction = result.catch(() => {});
    return result;
  };
  $disconnect = async () => {};
}
