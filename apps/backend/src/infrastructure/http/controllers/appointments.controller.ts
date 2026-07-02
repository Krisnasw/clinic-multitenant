import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Delete,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiSecurity, ApiBearerAuth } from '@nestjs/swagger';
import { AppointmentApplicationService } from '../../../core/application/services/appointment.service';
import { CreateAppointmentDto } from '../../../common/dtos/appointment/create-appointment.dto';
import { AppointmentResponseDto } from '../../../common/dtos/appointment/appointment-response.dto';
import { QueryAppointmentsDto } from '../../../common/dtos/appointment/query-appointments.dto';
import { TimeSlot } from '../../../core/domain/scheduling/value-objects/time-slot';
import { TenantId } from '../../../common/decorators/tenant-id.decorator';
import { ApiResponseInterceptor, IdempotencyInterceptor } from 'src/common/interceptors';
import { ResourceNotFoundException } from '../../../common/exceptions/scheduling.exceptions';
import { Idempotent } from '../../../common/decorators/idempotency.decorator';

@ApiTags('Appointments')
@ApiBearerAuth('bearer')
@ApiSecurity('X-Tenant-Id')
@UseInterceptors(ApiResponseInterceptor, IdempotencyInterceptor)
@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly appointmentService: AppointmentApplicationService,
  ) {}

  @Post()
  @Idempotent(86400) // 24 hours TTL
  @ApiOperation({ summary: 'Create a new appointment' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Appointment created successfully',
    type: AppointmentResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid input or scheduling conflict',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Scheduling conflict or duplicate idempotency key',
  })
  async create(
    @TenantId() tenantId: number,
    @Body() dto: CreateAppointmentDto,
  ): Promise<AppointmentResponseDto> {
    const timeSlot = new TimeSlot(new Date(dto.startsAt), new Date(dto.endsAt));

    const appointment = await this.appointmentService.createAppointment({
      tenantId,
      doctorId: dto.doctorId,
      patientId: dto.patientId,
      serviceId: dto.serviceId,
      roomId: dto.roomId,
      deviceIds: dto.deviceIds,
      timeSlot,
      notes: dto.notes,
    });

    return this.mapToResponseDto(appointment);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Appointment found',
    type: AppointmentResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Appointment not found',
  })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<AppointmentResponseDto> {
    const appointment = await this.appointmentService.getAppointment(id, tenantId);

    if (!appointment) {
      throw new ResourceNotFoundException('Appointment', id);
    }

    return this.mapToResponseDto(appointment);
  }

  @Get()
  @ApiOperation({ summary: 'Query appointments' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Appointments retrieved successfully',
    type: [AppointmentResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Missing required query parameters',
  })
  async findAll(
    @TenantId() tenantId: number,
    @Query() query: QueryAppointmentsDto,
  ): Promise<AppointmentResponseDto[]> {
    if (!query.doctorId) {
      throw new BadRequestException('doctorId query parameter is required');
    }

    const appointments = await this.appointmentService.getDoctorSchedule(
      query.doctorId,
      tenantId,
      new Date(query.from),
      new Date(query.to),
    );

    return appointments.map((appointment) => this.mapToResponseDto(appointment));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel an appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Appointment cancelled successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Appointment not found',
  })
  async cancel(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.appointmentService.cancelAppointment(id, tenantId);
  }

  private mapToResponseDto(appointment: any): AppointmentResponseDto {
    return {
      id: appointment.id,
      tenantId: appointment.tenantId,
      doctorId: appointment.doctorId,
      doctor: appointment.doctor
        ? {
            id: appointment.doctor.id,
            firstName: appointment.doctor.firstName,
            lastName: appointment.doctor.lastName,
            specialization: appointment.doctor.specialization,
          }
        : undefined,
      patientId: appointment.patientId,
      patient: appointment.patient
        ? {
            id: appointment.patient.id,
            firstName: appointment.patient.firstName,
            lastName: appointment.patient.lastName,
            email: appointment.patient.email,
            phone: appointment.patient.phone,
          }
        : undefined,
      serviceId: appointment.serviceId,
      service: appointment.service
        ? {
            id: appointment.service.id,
            name: appointment.service.name,
            durationMin: appointment.service.durationMin,
          }
        : undefined,
      roomId: appointment.roomId,
      room: appointment.room
        ? {
            id: appointment.room.id,
            name: appointment.room.name,
            roomNumber: appointment.room.roomNumber,
          }
        : undefined,
      deviceIds: appointment.appointment_devices?.map((ad: any) => ad.device_id) || [],
      devices: appointment.appointment_devices?.map((ad: any) => ({
        id: ad.devices.id,
        name: ad.devices.name,
        deviceType: ad.devices.deviceType,
      })) || [],
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      status: appointment.status,
      notes: appointment.notes,
      bufferBeforeMin: appointment.service?.bufferBeforeMin || 0,
      bufferAfterMin: appointment.service?.bufferAfterMin || 0,
    };
  }
}
