import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IPatientRepository } from '../../../../core/domain/clinic/repositories/patient.repository.interface';

@Injectable()
export class PatientRepository implements IPatientRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: number, tenantId: number) {
    return await this.prisma.patient.findFirst({
      where: { id, tenantId },
    });
  }

  async findByTenant(tenantId: number) {
    return await this.prisma.patient.findMany({
      where: { tenantId },
      orderBy: { lastName: 'asc' },
    });
  }

  async save(patient: any) {
    if (patient.id !== undefined && patient.id !== null) {
      const updated = await this.prisma.patient.updateMany({
        where: { id: patient.id, tenantId: patient.tenantId },
        data: {
          firstName: patient.firstName,
          lastName: patient.lastName,
          email: patient.email,
          phone: patient.phone,
          dateOfBirth: patient.dateOfBirth,
        },
      });

      if (updated.count === 0) {
        throw new Error('Patient not found');
      }

      return await this.findById(patient.id, patient.tenantId);
    } else {
      const { id, ...dataWithoutId } = patient;
      return await this.prisma.patient.create({
        data: {
          tenantId: dataWithoutId.tenantId,
          firstName: dataWithoutId.firstName,
          lastName: dataWithoutId.lastName,
          email: dataWithoutId.email,
          phone: dataWithoutId.phone,
          dateOfBirth: dataWithoutId.dateOfBirth,
        },
      });
    }
  }

  async delete(id: number, tenantId: number) {
    const result = await this.prisma.patient.deleteMany({
      where: { id, tenantId },
    });

    if (result.count === 0) {
      throw new Error('Patient not found');
    }
  }
}
