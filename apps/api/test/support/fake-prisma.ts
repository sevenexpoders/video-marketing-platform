import { randomUUID } from 'node:crypto';
import type { UserRole } from '@vmp/shared';
import { Prisma } from '../../src/generated/prisma/client.js';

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

export interface FakeProject {
  id: string;
  userId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

type Where = Record<string, unknown> & { OR?: Where[] };

/** Dates compare by time, ids (lower-case UUIDs) by text, as PostgreSQL orders them. */
const value = (x: unknown) => (x instanceof Date ? x.getTime() : x) as number | string;

/** Supports equality, `lte`, `lt`, `gt` and OR: all that the auth and project code use. */
function matches(row: object, { OR, ...fields }: Where): boolean {
  const record = row as Record<string, unknown>;
  return (
    Object.entries(fields).every(([key, wanted]) => {
      const actual = record[key];
      if (typeof wanted === 'object' && wanted !== null && 'lte' in wanted) {
        return value(actual) <= value(wanted.lte);
      }
      if (typeof wanted === 'object' && wanted !== null && 'lt' in wanted) {
        return value(actual) < value(wanted.lt);
      }
      if (typeof wanted === 'object' && wanted !== null && 'gt' in wanted) {
        return value(actual) > value(wanted.gt);
      }
      return value(actual) === value(wanted);
    }) &&
    (OR === undefined || OR.some((where) => matches(row, where)))
  );
}

type Select = Partial<Record<keyof FakeProject, boolean>>;

const pick = (row: FakeProject, select?: Select) =>
  select
    ? Object.fromEntries(Object.entries(row).filter(([key]) => select[key as keyof FakeProject]))
    : { ...row };

/** Prisma's answer when update() finds no row. */
const recordNotFound = () =>
  new Prisma.PrismaClientKnownRequestError('No record was found for an update.', {
    code: 'P2025',
    clientVersion: Prisma.prismaVersion.client,
  });

/** In-memory stand-in for the parts of PrismaService that authentication and projects use. */
export class FakePrisma {
  readonly users: FakeUser[] = [];
  sessions: FakeSession[] = [];
  authTokens: FakeAuthToken[] = [];
  projects: FakeProject[] = [];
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

  addProject(values: Partial<FakeProject> & Pick<FakeProject, 'userId'>): FakeProject {
    const now = new Date();
    const project: FakeProject = {
      id: randomUUID(),
      name: 'Project',
      createdAt: now,
      updatedAt: now,
      ...values,
    };
    this.projects.push(project);
    return project;
  }

  readonly project = {
    findMany: vi.fn(
      async ({
        where,
        orderBy,
        take,
        select,
      }: {
        where: Where;
        orderBy?: Partial<Record<keyof FakeProject, 'asc' | 'desc'>>[];
        take?: number;
        select?: Select;
      }) => {
        const rows = this.projects.filter((row) => matches(row, where));
        rows.sort((a, b) => {
          for (const order of orderBy ?? []) {
            const [[key, direction]] = Object.entries(order) as [[keyof FakeProject, string]];
            const [x, y] = [value(a[key]), value(b[key])];
            if (x !== y) return (x < y ? -1 : 1) * (direction === 'desc' ? -1 : 1);
          }
          return 0;
        });
        return rows.slice(0, take).map((row) => pick(row, select));
      },
    ),
    findFirst: vi.fn(async ({ where, select }: { where: Where; select?: Select }) => {
      const row = this.projects.find((project) => matches(project, where));
      return row ? pick(row, select) : null;
    }),
    count: async ({ where }: { where: Where }) =>
      this.projects.filter((row) => matches(row, where)).length,
    create: vi.fn(
      async ({ data, select }: { data: Pick<FakeProject, 'userId' | 'name'>; select?: Select }) =>
        pick(this.addProject(data), select),
    ),
    /** Like Prisma: `where` may add other fields to the id, and no match throws P2025. */
    update: async ({
      where,
      data,
      select,
    }: {
      where: Where;
      data: Partial<FakeProject>;
      select?: Select;
    }) => {
      const row = this.projects.find((project) => matches(project, where));
      if (!row) throw recordNotFound();
      Object.assign(row, data, { updatedAt: new Date() });
      return pick(row, select);
    },
    deleteMany: async ({ where }: { where: Where }) => {
      const before = this.projects.length;
      this.projects = this.projects.filter((row) => !matches(row, where));
      return { count: before - this.projects.length };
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
      const projects = this.projects.map((project) => ({ ...project }));
      try {
        return await work(this);
      } catch (error) {
        Object.assign(this, { sessions, authTokens, projects });
        this.users.forEach((user, index) => Object.assign(user, users[index]));
        throw error;
      }
    });
    this.lastTransaction = result.catch(() => {});
    return result;
  };
  $disconnect = async () => {};
}
