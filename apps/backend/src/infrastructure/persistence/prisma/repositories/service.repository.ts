import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IServiceRepository } from '../../../../core/domain/clinic/repositories/service.repository.interface';

@Injectable()
export class ServiceRepository implements IServiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: number, tenantId: number) {
    return await this.prisma.service.findFirst({
      where: { id, tenantId },
    });
  }

  async findByIdWithDoctors(id: number, tenantId: number) {
    return await this.prisma.service.findFirst({
      where: { id, tenantId },
      include: {
        service_doctors: {
          include: {
            doctors: true,
          },
        },
        service_devices: true,
      },
    });
  }

  async findByTenant(tenantId: number) {
    return await this.prisma.service.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async findActiveServices(tenantId: number) {
    return await this.prisma.service.findMany({
      where: { tenantId, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findDoctorsByService(serviceId: number, tenantId: number) {
    const serviceDoctors = await this.prisma.service_doctors.findMany({
      where: {
        service_id: serviceId,
        services: {
          tenantId,
          isActive: true,
        },
        doctors: {
          tenantId,
          isActive: true,
        },
      },
      include: {
        doctors: true,
      },
    });

    return serviceDoctors.map((sd) => sd.doctors);
  }

  async findByDoctor(doctorId: number, tenantId: number) {
    const serviceDoctors = await this.prisma.service_doctors.findMany({
      where: {
        doctor_id: doctorId,
        services: {
          tenantId,
          isActive: true,
        },
      },
      include: {
        services: true,
      },
    });

    return serviceDoctors.map((sd) => sd.services);
  }
}
