import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiSecurity, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { DoctorService } from '../../../core/application/services/doctor.service';
import { CreateDoctorDto } from '../../../common/dtos/doctor/create-doctor.dto';
import { UpdateDoctorDto } from '../../../common/dtos/doctor/update-doctor.dto';
import { DoctorResponseDto } from '../../../common/dtos/doctor/doctor-response.dto';
import { TenantId } from '../../../common/decorators/tenant-id.decorator';
import { ApiResponseInterceptor } from 'src/common/interceptors';

@ApiTags('Doctors')
@ApiBearerAuth('bearer')
@ApiSecurity('X-Tenant-Id')
@UseInterceptors(ApiResponseInterceptor)
@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctorService: DoctorService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new doctor' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Doctor created successfully',
    type: DoctorResponseDto,
  })
  async create(
    @TenantId() tenantId: number,
    @Body() dto: CreateDoctorDto,
  ): Promise<DoctorResponseDto> {
    return await this.doctorService.create({
      tenantId,
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      specialization: dto.specialization,
      isActive: dto.isActive,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all doctors' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Doctors retrieved successfully',
    type: [DoctorResponseDto],
  })
  async findAll(@TenantId() tenantId: number): Promise<DoctorResponseDto[]> {
    return await this.doctorService.findAll(tenantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Doctor found',
    type: DoctorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Doctor not found',
  })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<DoctorResponseDto> {
    return await this.doctorService.findById(id, tenantId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a doctor' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Doctor updated successfully',
    type: DoctorResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Doctor not found',
  })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDoctorDto,
  ): Promise<DoctorResponseDto> {
    return await this.doctorService.update(id, tenantId, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      specialization: dto.specialization,
      isActive: dto.isActive,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a doctor' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Doctor deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Doctor not found',
  })
  async remove(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.doctorService.delete(id, tenantId);
  }

  @Get(':id/schedule')
  @ApiOperation({ summary: 'Get doctor schedule for a date range' })
  @ApiParam({ name: 'id', description: 'Doctor ID', example: 1 })
  @ApiQuery({ 
    name: 'from', 
    description: 'Start date/time (ISO 8601)', 
    example: '2025-12-29T00:00:00+01:00',
    required: true 
  })
  @ApiQuery({ 
    name: 'to', 
    description: 'End date/time (ISO 8601)', 
    example: '2026-01-05T23:59:59+01:00',
    required: true 
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Doctor schedule retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Doctor not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid date parameters',
  })
  async getSchedule(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<any> {
    if (!from || !to) {
      throw new Error('Both "from" and "to" query parameters are required');
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);

    if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime())) {
      throw new Error('Invalid date format. Use ISO 8601 format (e.g., 2025-12-29T00:00:00+01:00)');
    }

    if (fromDate >= toDate) {
      throw new Error('Start date must be before end date');
    }

    return await this.doctorService.getSchedule(id, tenantId, fromDate, toDate);
  }
}
