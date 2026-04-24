import {
  Injectable, Logger, OnModuleInit, OnModuleDestroy,
} from '@nestjs/common';
import { EscalationsService } from '../escalations/escalations.service';
import { PermissionGrantsService } from '../permission-grants/permission-grants.service';
import { ImpersonationService } from '../impersonation/impersonation.service';
import { ProjectsService } from '../projects/projects.service';
import { EventsService } from '../events/events.service';
import { AppConfigService } from '../../config/config.service';

interface JobDef {
  name: string;
  intervalMs: number;
  run: () => Promise<unknown>;
}

/**
 * Lightweight in-process scheduler.
 *
 * Replaces Cloud Scheduler / cron in development. In a multi-instance prod
 * deployment this would be replaced by a leader-elected job runner — for now
 * the local-dev path stays simple.
 *
 * Disable via SCHEDULER_DISABLED=true (always disabled in test env).
 */
@Injectable()
export class SchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SchedulerService.name);
  private timers: NodeJS.Timeout[] = [];

  constructor(
    private readonly escalations: EscalationsService,
    private readonly grants: PermissionGrantsService,
    private readonly impersonation: ImpersonationService,
    private readonly projects: ProjectsService,
    private readonly events: EventsService,
    private readonly config: AppConfigService,
  ) {}

  onModuleInit(): void {
    if (this.config.nodeEnv === 'test') return;
    if (process.env['SCHEDULER_DISABLED'] === 'true') return;

    const jobs: JobDef[] = [
      { name: 'sweep_stale_no_shows',   intervalMs: 5 * 60_000,  run: () => this.escalations.sweepStaleNoShows() },
      { name: 'expire_permission_grants', intervalMs: 60_000,    run: () => this.grants.expireOverdue() },
      { name: 'expire_impersonations',  intervalMs: 60_000,      run: () => this.impersonation.expireStale() },
      { name: 'recompute_sla_at_risk',  intervalMs: 15 * 60_000, run: () => this.projects.recomputeAllSlaAtRisk() },
      { name: 'drain_event_outbox',     intervalMs: 30_000,      run: () => this.events.drainPending(200) },
    ];

    for (const job of jobs) {
      // Stagger first run so we don't hammer the DB at boot.
      const stagger = Math.floor(Math.random() * 30_000);
      const t = setTimeout(() => this.runForever(job), stagger);
      this.timers.push(t);
    }
    this.logger.log(`Scheduler started with ${jobs.length} jobs`);
  }

  onModuleDestroy(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }

  private runForever(job: JobDef): void {
    const tick = async () => {
      try {
        const r = await job.run();
        if (typeof r === 'number' && r > 0) {
          this.logger.log(`[${job.name}] processed ${r}`);
        }
      } catch (err) {
        this.logger.error(`[${job.name}] failed: ${(err as Error).message}`);
      } finally {
        const t = setTimeout(tick, job.intervalMs);
        this.timers.push(t);
      }
    };
    void tick();
  }
}
