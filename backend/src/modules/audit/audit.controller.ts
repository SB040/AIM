import { Controller, Get, Query, Param, ParseUUIDPipe, Res } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Response } from 'express';
import { AuditService, AuditQueryDto } from './audit.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestScope } from '../auth/guards/tenant.guard';

@ApiTags('audit')
@ApiBearerAuth('access-token')
@Controller({ path: 'audit', version: '1' })
export class AuditController {
  constructor(private readonly svc: AuditService) {}

  @Get()
  @RequirePermission('view_audit_log')
  @ApiOperation({ summary: 'Query audit log (paginated, filterable)' })
  findAll(@Query() query: AuditQueryDto, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findAll(query, scope);
  }

  @Get('export')
  @RequirePermission('export_audit_log')
  @ApiOperation({ summary: 'Export audit log as CSV' })
  async export(@Query() query: AuditQueryDto, @ScopeDecorator() scope: RequestScope, @Res() res: Response) {
    const csv = await this.svc.exportCsv(query, scope);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="audit-log.csv"');
    res.send(csv);
  }

  @Get(':id')
  @RequirePermission('view_audit_log')
  findOne(@Param('id', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.findOne(id, scope);
  }
}
