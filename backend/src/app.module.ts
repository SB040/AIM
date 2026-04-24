import {
  Module, MiddlewareConsumer, NestModule, RequestMethod,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { CorrelationIdMiddleware } from './common/middleware/correlation-id.middleware';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';

import { AuthModule } from './modules/auth/auth.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { VehiclesModule } from './modules/vehicles/vehicles.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { TechniciansModule } from './modules/technicians/technicians.module';
import { BillingModule } from './modules/billing/billing.module';
import { CoupaModule } from './modules/coupa/coupa.module';
import { SalesforceModule } from './modules/salesforce/salesforce.module';
import { AuditModule } from './modules/audit/audit.module';
import { MessagingModule } from './modules/messaging/messaging.module';

// V2 build-out modules
import { EventsModule } from './modules/events/events.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { WorkOrdersModule } from './modules/work-orders/work-orders.module';
import { ImpersonationModule } from './modules/impersonation/impersonation.module';
import { PermissionGrantsModule } from './modules/permission-grants/permission-grants.module';
import { EscalationsModule } from './modules/escalations/escalations.module';
import { ScopeAmendmentsModule } from './modules/scope-amendments/scope-amendments.module';
import { SnapshotsModule } from './modules/snapshots/snapshots.module';
import { TeamModule } from './modules/team/team.module';
import { FleetAppModule } from './modules/fleet-app/fleet-app.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { ServiceRequestsModule } from './modules/service-requests/service-requests.module';
import { CustomerInvoicesModule } from './modules/customer-invoices/customer-invoices.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    HealthModule,
    AuthModule,

    // Foundations
    EventsModule,
    NotificationsModule,
    PermissionGrantsModule,

    // Domain
    ProjectsModule,
    VehiclesModule,
    TasksModule,
    VendorsModule,
    TechniciansModule,
    WorkOrdersModule,
    BillingModule,
    CoupaModule,
    SalesforceModule,
    AuditModule,
    MessagingModule,

    // V2 build-out
    ImpersonationModule,
    EscalationsModule,
    ScopeAmendmentsModule,
    SnapshotsModule,
    TeamModule,
    FleetAppModule,
    DocumentsModule,
    ServiceRequestsModule,
    CustomerInvoicesModule,

    // Scheduler must be last so all dependencies are loaded.
    SchedulerModule,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(CorrelationIdMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
