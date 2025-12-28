import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IWorkingHoursRepository } from '../../../../core/domain/scheduling/repositories/working-hours.repository.interface';

@Injectable()
export class WorkingHoursRepository implements IWorkingHoursRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByDoctorAndWeekday(doctorId: number, weekday: number) {
    return await this.prisma.workingHours.findMany({
      where: {
        doctorId,
        weekday,
        isActive: true,
      },
      orderBy: {
        startTime: 'asc',
      },
    });
  }

  async findByDoctor(doctorId: number) {
    return await this.prisma.workingHours.findMany({
      where: {
        doctorId,
        isActive: true,
      },
    });
  }

  async findByDoctorIds(doctorIds: number[]) {
    return await this.prisma.workingHours.findMany({
      where: {
        doctorId: { in: doctorIds },
        isActive: true,
      },
      orderBy: [{ doctorId: 'asc' }, { weekday: 'asc' }],
    });
  }

  async save(entity: any) {
    return await this.prisma.$transaction(async (tx) => {
      if (entity.id) {
        return await tx.workingHours.update({
          where: { id: entity.id },
          data: {
            isActive: entity.isActive,
          },
        });
      } else {
        return await tx.workingHours.create({
          data: {
            tenantId: entity.tenantId,
            doctorId: entity.doctorId,
            weekday: entity.weekday,
            startTime: entity.startTime,
            endTime: entity.endTime,
            isActive: entity.isActive,
          },
        });
      }
    });
  }
}
