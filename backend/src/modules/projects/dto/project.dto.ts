import {
  IsString, IsOptional, IsUUID, IsEnum, IsDateString,
  IsNotEmpty, MaxLength, ValidateIf, IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type ProjectStatus =
  | 'draft' | 'scheduled' | 'active' | 'in_progress' | 'on_hold'
  | 'completed' | 'closed' | 'cancelled' | 'opp_closed_lost';

export type ProjectPriority = 'low' | 'normal' | 'high' | 'critical';

const ALL_STATUSES: ProjectStatus[] = [
  'draft','scheduled','active','in_progress','on_hold',
  'completed','closed','cancelled','opp_closed_lost',
];

const TRANSITION_STATUSES: ProjectStatus[] = [
  'scheduled','active','in_progress','on_hold',
  'completed','closed','cancelled','opp_closed_lost',
];

const REASON_REQUIRED_STATUSES: ProjectStatus[] = [
  'on_hold','cancelled','opp_closed_lost',
];

export class CreateProjectDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500)
  name: string;

  @ApiProperty() @IsUUID()
  customer_id: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsEnum(['low','normal','high','critical'])
  priority?: ProjectPriority;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  sla_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  kickoff_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  forecasted_end_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255)
  site_name?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  site_address?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  assignee_id?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255)
  sf_opportunity_id?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  sf_opportunity_name?: string;
}

export class UpdateProjectDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  name?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsEnum(['low','normal','high','critical'])
  priority?: ProjectPriority;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  sla_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  kickoff_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  forecasted_end_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  site_name?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  site_address?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  assignee_id?: string;
}

export class ChangeProjectStatusDto {
  @ApiProperty({ enum: TRANSITION_STATUSES })
  @IsEnum(TRANSITION_STATUSES)
  status: ProjectStatus;

  @ApiPropertyOptional({
    description: 'Required when transitioning to on_hold, cancelled, or opp_closed_lost',
  })
  @ValidateIf((o: ChangeProjectStatusDto) =>
    REASON_REQUIRED_STATUSES.includes(o.status))
  @IsString() @IsNotEmpty() @MaxLength(2000)
  reason?: string;
}

export class AssignVendorDto {
  @ApiProperty() @IsUUID()
  vendor_id: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  scope_notes?: string;
}

export class AssignAssigneeDto {
  @ApiProperty() @IsUUID()
  user_id: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

export class ProjectListQueryDto {
  @ApiPropertyOptional({ enum: ALL_STATUSES }) @IsOptional()
  status?: ProjectStatus;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  customer_id?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  assignee_id?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  sla_at_risk?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsString()
  search?: string;

  @ApiPropertyOptional() @IsOptional()
  page?: number;

  @ApiPropertyOptional() @IsOptional()
  limit?: number;
}

export { ALL_STATUSES, REASON_REQUIRED_STATUSES };
