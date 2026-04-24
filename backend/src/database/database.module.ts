import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';

/**
 * Global database module — imported once in AppModule.
 * DatabaseService (pg pool + Kysely) is available for injection
 * everywhere without re-importing this module.
 */
@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
