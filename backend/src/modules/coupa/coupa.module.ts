import { Module } from '@nestjs/common';
import { CoupaController } from './coupa.controller';
import { CoupaService } from './coupa.service';
import { CoupaPoDraftListener } from './coupa-po-draft.listener';

@Module({
  controllers: [CoupaController],
  providers: [CoupaService, CoupaPoDraftListener],
  exports: [CoupaService],
})
export class CoupaModule {}
