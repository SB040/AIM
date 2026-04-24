import { Module } from '@nestjs/common';
import { FleetAppController } from './fleet-app.controller';
import { FleetAppService } from './fleet-app.service';

@Module({
  controllers: [FleetAppController],
  providers: [FleetAppService],
  exports: [FleetAppService],
})
export class FleetAppModule {}
