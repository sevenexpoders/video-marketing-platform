import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type CreateProjectRequest,
  createProjectRequestSchema,
  type ListProjectsQuery,
  listProjectsQuerySchema,
  type Project,
  type ProjectList,
  type ProjectParams,
  projectParamsSchema,
  type RenameProjectRequest,
  renameProjectRequestSchema,
} from '@vmp/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { SignedInUser } from '../common/auth/current-user.decorator.js';
import { ProjectsService } from './projects.service.js';

/**
 * The signed-in user's own projects. Open to customers and admins alike,
 * each for their own projects only: the owner is always the session's user.
 * Called by the Next.js server, never directly by browsers.
 */
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(
    @SignedInUser() user: AuthenticatedUser,
    @Query({ schema: listProjectsQuerySchema }) query: ListProjectsQuery,
  ): Promise<ProjectList> {
    return this.projects.list(user.id, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @SignedInUser() user: AuthenticatedUser,
    @Body({ schema: createProjectRequestSchema }) body: CreateProjectRequest,
  ): Promise<Project> {
    return this.projects.create(user.id, body.name);
  }

  @Get(':id')
  get(
    @SignedInUser() user: AuthenticatedUser,
    @Param({ schema: projectParamsSchema }) { id }: ProjectParams,
  ): Promise<Project> {
    return this.projects.get(user.id, id);
  }

  @Patch(':id')
  rename(
    @SignedInUser() user: AuthenticatedUser,
    @Param({ schema: projectParamsSchema }) { id }: ProjectParams,
    @Body({ schema: renameProjectRequestSchema }) body: RenameProjectRequest,
  ): Promise<Project> {
    return this.projects.rename(user.id, id, body.name);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @SignedInUser() user: AuthenticatedUser,
    @Param({ schema: projectParamsSchema }) { id }: ProjectParams,
  ): Promise<void> {
    await this.projects.delete(user.id, id);
  }
}
