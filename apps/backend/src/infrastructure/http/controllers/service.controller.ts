import { Controller, Get, HttpStatus, Param, ParseIntPipe, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiParam, ApiResponse, ApiSecurity, ApiTags, ApiBearerAuth } from "@nestjs/swagger";
import { TenantId } from "src/common/decorators";
import { ApiResponseInterceptor } from "src/common/interceptors";
import { ClinicServiceService } from "src/core/application/services/clinic-service.service";

@ApiTags('Clinic Services')
@ApiBearerAuth('bearer')
@ApiSecurity('X-Tenant-Id')
@UseInterceptors(ApiResponseInterceptor)
@Controller('services')
export class ServicesController {
    constructor(private readonly clinicServiceService: ClinicServiceService) { }

    @Get()
    @ApiOperation({ summary: 'Query Services' })
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Query Services',
    })
    async getServices(
        @TenantId() tenantId: number
    ) {
        return await this.clinicServiceService.findActiveServices(tenantId);
    }

    @Get(':id/doctors')
    @ApiOperation({ summary: 'Get doctors for a specific service' })
    @ApiParam({ name: 'id', description: 'Service ID' })
    @ApiResponse({
        status: HttpStatus.OK,
        description: 'Returns list of doctors who can perform this service',
    })
    async getServiceDoctors(
        @Param('id', ParseIntPipe) id: number,
        @TenantId() tenantId: number
    ) {
        return await this.clinicServiceService.findDoctorsByService(id, tenantId);
    }
}