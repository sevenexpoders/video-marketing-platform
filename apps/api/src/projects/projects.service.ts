import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  API_ERROR_CODES,
  type ListProjectsQuery,
  PROJECT_LIMIT_PER_USER,
  type Project,
  type ProjectList,
} from '@vmp/shared';
import { lockUser } from '../auth/lock-user.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { decodeProjectCursor, encodeProjectCursor } from './project-cursor.js';
import { ProjectRateLimiter } from './project-rate-limiter.js';

/** The columns a caller may see. Never the owner. */
const PUBLIC_FIELDS = { id: true, name: true, createdAt: true, updatedAt: true } as const;

interface ProjectRow {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const toProject = ({ id, name, createdAt, updatedAt }: ProjectRow): Project => ({
  id,
  name,
  createdAt: createdAt.toISOString(),
  updatedAt: updatedAt.toISOString(),
});

/** The same answer for a project that does not exist and one of someone else's. */
const notFound = () =>
  new NotFoundException({ message: 'Project not found', code: API_ERROR_CODES.notFound });

/**
 * Projects of the signed-in user. Every method takes the owner's id from the
 * session (never from the request) and puts it in the query itself, so a
 * project of anyone else can be neither read nor changed. Changes are rate
 * limited per user first; the input has already passed validation by then.
 */
@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: ProjectRateLimiter,
  ) {}

  async list(userId: string, { cursor, limit }: ListProjectsQuery): Promise<ProjectList> {
    const after = cursor === undefined ? null : decodeProjectCursor(cursor);
    if (cursor !== undefined && !after) {
      throw new BadRequestException({
        message: ['cursor: Invalid cursor'],
        code: API_ERROR_CODES.validationFailed,
      });
    }
    const rows = await this.prisma.project.findMany({
      where: {
        userId,
        ...(after && {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      // One more than asked, to know whether another page follows.
      take: limit + 1,
      select: PUBLIC_FIELDS,
    });
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(toProject),
      nextCursor: rows.length > limit && last ? encodeProjectCursor(last) : null,
    };
  }

  async get(userId: string, id: string): Promise<Project> {
    const row = await this.prisma.project.findFirst({
      where: { id, userId },
      select: PUBLIC_FIELDS,
    });
    if (!row) throw notFound();
    return toProject(row);
  }

  /**
   * The owner's row stays locked until the project is created, so two
   * requests at once cannot both slip under the limit.
   */
  async create(userId: string, name: string): Promise<Project> {
    await this.limits.countCreate(userId);
    const row = await this.prisma.$transaction(async (tx) => {
      if (!(await lockUser(tx, userId))) {
        // Deleted while signed in: the session goes with the account.
        throw new UnauthorizedException({
          message: 'Authentication required',
          code: API_ERROR_CODES.unauthenticated,
        });
      }
      if ((await tx.project.count({ where: { userId } })) >= PROJECT_LIMIT_PER_USER) {
        throw new ConflictException({
          message: `You can have at most ${PROJECT_LIMIT_PER_USER} projects. Delete one to make room.`,
          code: API_ERROR_CODES.projectLimitReached,
        });
      }
      return tx.project.create({ data: { userId, name }, select: PUBLIC_FIELDS });
    });
    return toProject(row);
  }

  async rename(userId: string, id: string, name: string): Promise<Project> {
    await this.limits.countRename(userId);
    try {
      const row = await this.prisma.project.update({
        where: { id, userId },
        data: { name },
        select: PUBLIC_FIELDS,
      });
      return toProject(row);
    } catch (error) {
      throw isRecordNotFound(error) ? notFound() : error;
    }
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.limits.countDelete(userId);
    const { count } = await this.prisma.project.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
  }
}

/** Prisma's "no row matched" for update and delete. */
function isRecordNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}
