import {
  Controller, Get, Post, Body, Param, Query, ParseUUIDPipe, Req,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength,
} from 'class-validator';
import { DocumentsService } from './documents.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator }
  from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { Audit } from '../../common/interceptors/audit.interceptor';

class CreateDocumentBody {
  @ApiProperty({ enum: ['no_show_policy','baa','sow','sow_amendment','msa','custom'] })
  @IsEnum(['no_show_policy','baa','sow','sow_amendment','msa','custom'])
  kind: 'no_show_policy'|'baa'|'sow'|'sow_amendment'|'msa'|'custom';

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() body_md?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() storage_url?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() customer_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() project_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() requires_signature?: boolean;
}

class SignBody {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) signature_text: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) signer_title?: string;
}

class DeclineBody {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) reason: string;
}

@ApiTags('documents')
@ApiBearerAuth('access-token')
@Controller({ path: 'documents', version: '1' })
export class DocumentsController {
  constructor(private readonly svc: DocumentsService) {}

  @Post()
  @RequirePermission('edit_project')
  @Audit({ action: 'create_document', module: 'documents',
           entityType: 'document', getEntityId: (r) => r?.id })
  create(
    @Body() dto: CreateDocumentBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.create(dto, scope, user.sub); }

  @Get()
  @ApiOperation({ summary: 'List documents (customer-scoped if customer login)' })
  list(
    @ScopeDecorator() scope: RequestScope,
    @Query('project_id') projectId?: string,
  ) {
    if (projectId) return this.svc.listForProject(projectId, scope);
    return this.svc.listForCustomer(scope);
  }

  @Get(':id')
  one(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) { return this.svc.getOne(id, scope); }

  @Post(':id/sign')
  @Audit({ action: 'sign_document', module: 'documents',
           entityType: 'document', getEntityId: (_, req) => req?.params?.id })
  sign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SignBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
    @Req() req: Request,
  ) { return this.svc.sign(id, dto, scope, user, req.ip, req.get('user-agent') ?? undefined); }

  @Post(':id/decline')
  @Audit({ action: 'decline_document', module: 'documents',
           entityType: 'document', getEntityId: (_, req) => req?.params?.id })
  decline(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeclineBody,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: JwtPayload,
  ) { return this.svc.decline(id, dto.reason, scope, user); }
}
