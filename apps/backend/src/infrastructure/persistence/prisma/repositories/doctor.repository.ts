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
    return await this.prisma.$transaction(async (tx) => {
      if (doctor.id !== undefined && doctor.id !== null) {
        const updated = await tx.doctor.updateMany({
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

        return await tx.doctor.findFirst({
          where: { id: doctor.id, tenantId: doctor.tenantId },
        });
      } else {

        const createData = {
          tenantId: doctor.tenantId,
          firstName: doctor.firstName,
          lastName: doctor.lastName,
          email: doctor.email,
          specialization: doctor.specialization || null,
          isActive: doctor.isActive ?? true,
        };

        return await tx.doctor.create({
          data: createData,
        });
      }
    });
  }

  async delete(id: number, tenantId: number) {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.doctor.deleteMany({
        where: { id, tenantId },
      });

      if (result.count === 0) {
        throw new Error('Doctor not found');
      }
    });
  }

  async getSchedule(id: number, tenantId: number, from: Date, to: Date): Promise<any> {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id, tenantId },
      include: {
        appointments: {
          where: {
            startsAt: {
              gte: from,
              lte: to,
            },
            status: {
              not: 'cancelled',
            },
          },
          include: {
            doctor: true,
            patient: true,
            service: true,
            room: true,
            appointment_devices: {
              include: {
                devices: true,
              },
            },
          },
          orderBy: {
            startsAt: 'asc',
          },
        },
        workingHours: true,
      },
    });

    if (!doctor) {
      return [];
    }

    return doctor.appointments;
  }
}
