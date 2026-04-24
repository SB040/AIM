import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { configValidationSchema } from './config.schema';
import { AppConfigService } from './config.service';

/**
 * Global config module — imported once in AppModule.
 * AppConfigService is available for injection everywhere
 * without re-importing this module.
 */
@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      // We never read .env files. Secrets come from process.env only;
      // see SECRETS.md for supported injection methods.
      ignoreEnvFile: true,
      validationSchema: configValidationSchema,
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class ConfigModule {}
