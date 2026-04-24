import { Module } from '@nestjs/common';
import { ScopeAmendmentsController } from './scope-amendments.controller';
import { ScopeAmendmentsService } from './scope-amendments.service';

@Module({
  controllers: [ScopeAmendmentsController],
  providers: [ScopeAmendmentsService],
  exports: [ScopeAmendmentsService],
})
export class ScopeAmendmentsModule {}
