import { Global, Module } from '@nestjs/common';
import { PermissionGrantsController } from './permission-grants.controller';
import { PermissionGrantsService } from './permission-grants.service';

@Global()
@Module({
  controllers: [PermissionGrantsController],
  providers: [PermissionGrantsService],
  exports: [PermissionGrantsService],
})
export class PermissionGrantsModule {}
