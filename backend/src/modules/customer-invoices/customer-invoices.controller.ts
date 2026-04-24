import {
  Controller, Get, Param, Query, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CustomerInvoicesService } from './customer-invoices.service';
import { RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { RequestScope } from '../auth/guards/tenant.guard';

@ApiTags('customer-invoices')
@ApiBearerAuth('access-token')
@Controller({ path: 'customer/invoices', version: '1' })
export class CustomerInvoicesController {
  constructor(private readonly svc: CustomerInvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List invoices visible to the current customer' })
  list(
    @ScopeDecorator() scope: RequestScope,
    @Query('project_id') projectId?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.list(
      scope,
      { project_id: projectId, status },
      page ? parseInt(page) : 1, limit ? parseInt(limit) : 25,
    );
  }

  @Get(':id')
  one(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.findOne(id, scope); }
}
