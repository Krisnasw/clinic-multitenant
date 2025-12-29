import {
  Controller,
  Get,
  Query,
  UseGuards,
  UseInterceptors,
  HttpStatus,
  Param,
  ParseIntPipe,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity, ApiParam, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { TenantId } from '../../../common/decorators/tenant-id.decorator';
import { ApiResponseInterceptor } from '../../../common/interceptors';
import { AvailabilityQueryDto } from '../../../common/dtos/availability/availability-query.dto';
import { AvailabilityResponseDto } from '../../../common/dtos/availability/availability-response.dto';
import { TimeSlotDto } from '../../../common/dtos/availability/time-slot.dto';
import { AvailabilityService } from '../../../core/domain/scheduling/services/availability.service';
import { IServiceRepository } from '../../../core/domain/clinic/repositories/service.repository.interface';
import { IDoctorRepository } from '../../../core/domain/clinic/repositories/doctor.repository.interface';

@ApiTags('Availability')
@ApiBearerAuth('bearer')
@Controller('availability')
@UseGuards(TenantGuard)
@ApiSecurity('X-Tenant-Id')
@UseInterceptors(ApiResponseInterceptor)
export class AvailabilityController {
  constructor(
    private readonly availabilityService: AvailabilityService,
    @Inject('IServiceRepository') private readonly serviceRepository: IServiceRepository,
    @Inject('IDoctorRepository') private readonly doctorRepository: IDoctorRepository,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Search for available appointment slots' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Available slots retrieved successfully',
    type: AvailabilityResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid query parameters',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Service not found',
  })
  async searchAvailability(
    @TenantId() tenantId: number,
    @Query() query: AvailabilityQueryDto,
  ): Promise<AvailabilityResponseDto> {
    const from = new Date(query.from);
    const to = new Date(query.to);

    // Validate date range
    if (from >= to) {
      throw new BadRequestException('Start date must be before end date');
    }

    // Validate date range is not too large (max 30 days)
    const daysDiff = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);
    if (daysDiff > 30) {
      throw new BadRequestException('Date range cannot exceed 30 days');
    }

    // Get service details
    const service = await this.serviceRepository.findByIdWithDoctors(query.serviceId, tenantId);
    if (!service) {
      throw new BadRequestException('Service not found');
    }

    // Parse doctorIds if provided
    let doctorIdsFilter: number[] | undefined;
    if (query.doctorIds) {
      doctorIdsFilter = query.doctorIds.split(',').map(id => parseInt(id.trim(), 10));
      // Validate all IDs are valid numbers
      if (doctorIdsFilter.some(id => isNaN(id))) {
        throw new BadRequestException('Invalid doctor IDs format');
      }
    } else if (query.doctorId) {
      doctorIdsFilter = [query.doctorId];
    }

    // Find available slots
    const limit = query.limit || 3;
    const availableSlots = await this.availabilityService.findAvailableSlots(
      query.serviceId,
      tenantId,
      from,
      to,
      limit,
      doctorIdsFilter,
    );

    // Enrich slots with doctor names
    const enrichedSlots: TimeSlotDto[] = await Promise.all(
      availableSlots.map(async (slot) => {
        const doctor = await this.doctorRepository.findById(slot.doctorId, tenantId);
        return {
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          doctorId: slot.doctorId,
          doctorName: doctor ? `Dr. ${doctor.firstName} ${doctor.lastName}` : undefined,
          roomId: slot.roomId,
          deviceIds: slot.deviceIds || [],
        };
      }),
    );

    return {
      serviceId: service.id,
      serviceName: service.name,
      durationMin: service.durationMin,
      bufferBeforeMin: service.bufferBeforeMin,
      bufferAfterMin: service.bufferAfterMin,
      availableSlots: enrichedSlots,
      totalSlots: enrichedSlots.length,
      searchFrom: from,
      searchTo: to,
    };
  }

  @Get('doctor/:id')
  @ApiOperation({ summary: 'Get availability for a specific doctor' })
  @ApiParam({ name: 'id', description: 'Doctor ID', example: 1 })
  @ApiQuery({ name: 'serviceId', description: 'Service ID', example: 1, required: true })
  @ApiQuery({ name: 'from', description: 'Start date/time (ISO 8601)', example: '2025-12-29T08:00:00+01:00', required: true })
  @ApiQuery({ name: 'to', description: 'End date/time (ISO 8601)', example: '2026-01-05T18:00:00+01:00', required: true })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Doctor availability retrieved successfully',
    type: [TimeSlotDto],
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid query parameters',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Doctor not found',
  })
  async getDoctorAvailability(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) doctorId: number,
    @Query('serviceId', ParseIntPipe) serviceId: number,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<TimeSlotDto[]> {
    const fromDate = new Date(from);
    const toDate = new Date(to);

    // Validate date range
    if (fromDate >= toDate) {
      throw new BadRequestException('Start date must be before end date');
    }

    // Validate date range is not too large (max 30 days)
    const daysDiff = (toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24);
    if (daysDiff > 30) {
      throw new BadRequestException('Date range cannot exceed 30 days');
    }

    // Validate doctor exists
    const doctor = await this.doctorRepository.findById(doctorId, tenantId);
    if (!doctor) {
      throw new BadRequestException('Doctor not found');
    }

    // Get service details
    const service = await this.serviceRepository.findById(serviceId, tenantId);
    if (!service) {
      throw new BadRequestException('Service not found');
    }

    // Find available slots for this doctor
    const availableSlots = await this.availabilityService.getDoctorAvailability(
      doctorId,
      tenantId,
      fromDate,
      toDate,
      service.durationMin,
      service.bufferBeforeMin,
      service.bufferAfterMin,
    );

    return availableSlots.map((slot) => ({
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      doctorId: slot.doctorId,
      doctorName: `Dr. ${doctor.firstName} ${doctor.lastName}`,
      roomId: slot.roomId,
      deviceIds: slot.deviceIds || [],
    }));
  }
}
