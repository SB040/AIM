import {
  Controller, Get, Post, Patch, Body, Param, ParseUUIDPipe,
  UseInterceptors, UploadedFile, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { VehiclesService } from './vehicles.service';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser, RequestScope as ScopeDecorator } from '../auth/decorators/current-user.decorator';
import { RequestUser } from '../auth/interfaces/jwt-payload.interface';
import { RequestScope } from '../auth/guards/tenant.guard';
import { IsString, IsOptional } from 'class-validator';

class UpdateLocationDto {
  @IsString() location_name: string;
  @IsString() location_address: string;
}

class RequestLocationChangeDto {
  @IsString() new_location_name: string;
  @IsString() new_location_address: string;
  @IsOptional() @IsString() reason?: string;
}

class ReviewLocationChangeDto {
  status: 'approved' | 'rejected';
  @IsOptional() @IsString() review_notes?: string;
}

@ApiTags('vehicles')
@ApiBearerAuth('access-token')
@Controller({ path: 'projects/:projectId/vehicles', version: '1' })
export class VehiclesController {
  constructor(private readonly svc: VehiclesService) {}

  @Post('bulk')
  @RequirePermission('upload_vehicles')
  @ApiOperation({ summary: 'Bulk upload vehicles via CSV' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (_, file, cb) => {
      if (!file.mimetype.includes('csv') && !file.originalname.endsWith('.csv')) {
        cb(new BadRequestException('Only CSV files are accepted'), false);
      } else {
        cb(null, true);
      }
    },
  }))
  bulkUpload(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @UploadedFile() file: Express.Multer.File,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    if (!file) throw new BadRequestException('CSV file is required');
    return this.svc.bulkUploadCsv(projectId, file.buffer, scope, user.sub);
  }

  @Get()
  @RequirePermission('view_vehicle')
  @ApiOperation({ summary: 'List all vehicles in project' })
  findAll(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.findAll(projectId, scope);
  }

  @Get(':id')
  @RequirePermission('view_vehicle')
  @ApiOperation({ summary: 'Get vehicle detail' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.findOne(id, scope);
  }

  @Patch(':id/location')
  @RequirePermission('change_vehicle_location')
  @ApiOperation({ summary: 'Update vehicle location (ops)' })
  updateLocation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLocationDto,
    @ScopeDecorator() scope: RequestScope,
  ) {
    return this.svc.updateLocation(id, dto, scope);
  }

  @Post(':id/location-change')
  @RequirePermission('request_location_change')
  @ApiOperation({ summary: 'Customer: request vehicle location change' })
  requestLocationChange(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestLocationChangeDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.requestLocationChange(id, dto, scope, user.sub);
  }

  @Patch('location-changes/:requestId/review')
  @RequirePermission('approve_location_change')
  @ApiOperation({ summary: 'Approve or reject location change request' })
  reviewLocationChange(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: ReviewLocationChangeDto,
    @ScopeDecorator() scope: RequestScope,
    @CurrentUser() user: RequestUser,
  ) {
    return this.svc.reviewLocationChange(requestId, dto, scope, user.sub);
  }
}
