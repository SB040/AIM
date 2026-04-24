import {
  IsString, IsOptional, IsUUID, IsEnum, IsDateString,
  IsNotEmpty, MaxLength, IsArray,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type WorkOrderStatus =
  | 'draft' | 'po_pending' | 'po_approved'
  | 'in_progress' | 'completed' | 'cancelled' | 'po_rejected';

export class CreateWorkOrderDto {
  @ApiProperty() @IsUUID()
  project_id: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(80)
  code: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500)
  name: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  scope_notes?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255)
  site_name?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  site_address?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  target_start_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  target_end_date?: string;

  @ApiPropertyOptional({ description: 'Optional list of task IDs to attach to this WO' })
  @IsOptional() @IsArray() @IsUUID('4', { each: true })
  task_ids?: string[];
}

export class UpdateWorkOrderDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  name?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  scope_notes?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255)
  site_name?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  site_address?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  target_start_date?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  target_end_date?: string;
}

export class AssignWorkOrderVendorDto {
  @ApiProperty() @IsUUID()
  vendor_id: string;
}

export class ChangeWorkOrderStatusDto {
  @ApiProperty({ enum: ['in_progress','completed','cancelled'] })
  @IsEnum(['in_progress','completed','cancelled'])
  status: WorkOrderStatus;

  @ApiPropertyOptional() @IsOptional() @IsString()
  reason?: string;
}

export class WorkOrderListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID()
  project_id?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  vendor_id?: string;

  @ApiPropertyOptional() @IsOptional()
  status?: WorkOrderStatus;

  @ApiPropertyOptional() @IsOptional() page?: number;
  @ApiPropertyOptional() @IsOptional() limit?: number;
}
