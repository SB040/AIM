import { Controller, Get, Post, Patch, Body, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MessagingService } from './messaging.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { IsString } from 'class-validator';

class SendMessageDto { @IsString() body: string; }

@ApiTags('messaging')
@ApiBearerAuth('access-token')
@Controller({ path: 'projects/:projectId/messages', version: '1' })
export class MessagingController {
  constructor(private readonly svc: MessagingService) {}

  @Post() @RequirePermission('send_message')
  send(@Param('projectId', ParseUUIDPipe) id: string, @Body() dto: SendMessageDto,
       @ScopeDecorator() scope: RequestScope, @CurrentUser() user: RequestUser) {
    return this.svc.sendMessage(id, dto.body, scope, user.sub);
  }

  @Get() @RequirePermission('view_messages')
  list(@Param('projectId', ParseUUIDPipe) id: string, @ScopeDecorator() scope: RequestScope) {
    return this.svc.getMessages(id, scope);
  }

  @Patch('read') @RequirePermission('view_messages')
  markRead(@Param('projectId', ParseUUIDPipe) id: string,
           @ScopeDecorator() scope: RequestScope, @CurrentUser() user: RequestUser) {
    return this.svc.markRead(id, scope, user.sub);
  }
}
