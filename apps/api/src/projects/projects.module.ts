import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ProjectRateLimiter } from './project-rate-limiter.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

/**
 * Video projects. Authentication comes from the global guards in AppModule;
 * AuthModule only lends its Redis rate limits.
 */
@Module({
  imports: [AuthModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectRateLimiter],
})
export class ProjectsModule {}
