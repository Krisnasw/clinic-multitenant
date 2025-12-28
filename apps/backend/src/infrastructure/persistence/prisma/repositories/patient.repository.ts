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
    return await this.prisma.$transaction(async (tx) => {
      if (patient.id !== undefined && patient.id !== null) {
        const updated = await tx.patient.updateMany({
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

        return await tx.patient.findFirst({
          where: { id: patient.id, tenantId: patient.tenantId },
        });
      } else {
        // Explicitly create data object without id
        const createData = {
          tenantId: patient.tenantId,
          firstName: patient.firstName,
          lastName: patient.lastName,
          email: patient.email || null,
          phone: patient.phone || null,
          dateOfBirth: patient.dateOfBirth || null,
        };

        return await tx.patient.create({
          data: createData,
        });
      }
    });
  }

  async delete(id: number, tenantId: number) {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.patient.deleteMany({
        where: { id, tenantId },
      });

      if (result.count === 0) {
        throw new Error('Patient not found');
      }
    });
  }
}
