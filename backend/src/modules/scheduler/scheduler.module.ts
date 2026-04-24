import { Module } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { EscalationsModule } from '../escalations/escalations.module';
import { PermissionGrantsModule } from '../permission-grants/permission-grants.module';
import { ImpersonationModule } from '../impersonation/impersonation.module';
import { ProjectsModule } from '../projects/projects.module';

@Module({
  imports: [
    EscalationsModule, PermissionGrantsModule,
    ImpersonationModule, ProjectsModule,
  ],
  providers: [SchedulerService],
  exports: [SchedulerService],
})
export class SchedulerModule {}
