import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { DatabaseService } from '../database/database.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  private readonly bootTime = Date.now();

  constructor(private readonly db: DatabaseService) {}

  @Get()
  @ApiOperation({
    summary: 'System health check',
    description:
      'Returns application status, database connectivity, and system metrics. ' +
      'Used by load balancers and Kubernetes readiness probes.',
  })
  @ApiResponse({ status: 200, description: 'System is healthy' })
  @ApiResponse({ status: 503, description: 'One or more dependencies unavailable' })
  async check() {
    const dbHealthy = await this.db.isHealthy();
    const poolStats = this.db.poolStats;
    const status = dbHealthy ? 'ok' : 'degraded';

    return {
      status,
      version: process.env['npm_package_version'] ?? '1.0.0',
      uptime_seconds: Math.floor((Date.now() - this.bootTime) / 1000),
      timestamp: new Date().toISOString(),
      services: {
        database: {
          status: dbHealthy ? 'ok' : 'error',
          pool: {
            total: poolStats.total,
            idle: poolStats.idle,
            waiting: poolStats.waiting,
          },
        },
      },
      system: {
        node_version: process.version,
        platform: process.platform,
        memory: {
          heap_used_mb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          heap_total_mb: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
          rss_mb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        },
      },
    };
  }
}
