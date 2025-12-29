import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiSecurity, ApiBearerAuth } from '@nestjs/swagger';
import { PatientService } from '../../../core/application/services/patient.service';
import { CreatePatientDto } from '../../../common/dtos/patient/create-patient.dto';
import { UpdatePatientDto } from '../../../common/dtos/patient/update-patient.dto';
import { PatientResponseDto } from '../../../common/dtos/patient/patient-response.dto';
import { TenantId } from '../../../common/decorators/tenant-id.decorator';
import { ApiResponseInterceptor } from 'src/common/interceptors';

@ApiTags('Patients')
@ApiBearerAuth('bearer')
@ApiSecurity('X-Tenant-Id')
@UseInterceptors(ApiResponseInterceptor)
@Controller('patients')
export class PatientsController {
  constructor(private readonly patientService: PatientService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new patient' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Patient created successfully',
    type: PatientResponseDto,
  })
  async create(
    @TenantId() tenantId: number,
    @Body() dto: CreatePatientDto,
  ): Promise<PatientResponseDto> {
    return await this.patientService.create({
      tenantId,
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      phone: dto.phone,
      dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Get all patients' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Patients retrieved successfully',
    type: [PatientResponseDto],
  })
  async findAll(@TenantId() tenantId: number): Promise<PatientResponseDto[]> {
    return await this.patientService.findAll(tenantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get patient by ID' })
  @ApiParam({ name: 'id', description: 'Patient ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Patient found',
    type: PatientResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Patient not found',
  })
  async findOne(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<PatientResponseDto> {
    return await this.patientService.findById(id, tenantId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a patient' })
  @ApiParam({ name: 'id', description: 'Patient ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Patient updated successfully',
    type: PatientResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Patient not found',
  })
  async update(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePatientDto,
  ): Promise<PatientResponseDto> {
    return await this.patientService.update(id, tenantId, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      phone: dto.phone,
      dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a patient' })
  @ApiParam({ name: 'id', description: 'Patient ID' })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Patient deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Patient not found',
  })
  async remove(
    @TenantId() tenantId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.patientService.delete(id, tenantId);
  }
}
