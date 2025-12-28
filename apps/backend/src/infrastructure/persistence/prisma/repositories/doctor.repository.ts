import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IDoctorRepository } from '../../../../core/domain/clinic/repositories/doctor.repository.interface';

@Injectable()
export class DoctorRepository implements IDoctorRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: number, tenantId: number) {
    return await this.prisma.doctor.findFirst({
      where: { id, tenantId },
    });
  }

  async findByTenant(tenantId: number) {
    return await this.prisma.doctor.findMany({
      where: { tenantId },
      orderBy: { lastName: 'asc' },
    });
  }

  async findActiveByTenant(tenantId: number) {
    return await this.prisma.doctor.findMany({
      where: { tenantId, isActive: true },
      orderBy: { lastName: 'asc' },
    });
  }

  async save(doctor: any) {
    if (doctor.id !== undefined && doctor.id !== null) {
      const updated = await this.prisma.doctor.updateMany({
        where: { id: doctor.id, tenantId: doctor.tenantId },
        data: {
          firstName: doctor.firstName,
          lastName: doctor.lastName,
          email: doctor.email,
          specialization: doctor.specialization,
          isActive: doctor.isActive,
        },
      });

      if (updated.count === 0) {
        throw new Error('Doctor not found');
      }

      return await this.findById(doctor.id, doctor.tenantId);
    } else {
      const { id, ...dataWithoutId } = doctor;
      return await this.prisma.doctor.create({
        data: {
          tenantId: dataWithoutId.tenantId,
          firstName: dataWithoutId.firstName,
          lastName: dataWithoutId.lastName,
          email: dataWithoutId.email,
          specialization: dataWithoutId.specialization,
          isActive: dataWithoutId.isActive ?? true,
        },
      });
    }
  }
}
