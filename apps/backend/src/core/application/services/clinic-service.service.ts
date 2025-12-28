import { Injectable } from "@nestjs/common";
import { ResilientDatabase } from "src/common/decorators";
import { ServiceRepository } from "src/infrastructure/persistence/prisma/repositories/service.repository";

@Injectable()
export class ClinicServiceService {
    constructor(
        private readonly serviceRepository: ServiceRepository
    ) {}

    @ResilientDatabase()
    async findActiveServices(tenantId: number) {
        return await this.serviceRepository.findActiveServices(tenantId);
    }

    @ResilientDatabase()
    async findDoctorsByService(serviceId: number, tenantId: number) {
        return await this.serviceRepository.findDoctorsByService(serviceId, tenantId);
    }
}