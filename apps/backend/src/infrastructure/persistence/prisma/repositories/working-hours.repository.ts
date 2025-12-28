import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { IWorkingHoursRepository } from '../../../../core/domain/scheduling/repositories/working-hours.repository.interface';

@Injectable()
export class WorkingHoursRepository implements IWorkingHoursRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByDoctorAndWeekday(doctorId: number, weekday: number) {
    return await this.prisma.workingHours.findFirst({
      where: {
        doctorId,
        weekday,
        isActive: true,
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

  async save(entity: any) {
    if (entity.id) {
      return await this.prisma.workingHours.update({
        where: { id: entity.id },
        data: {
          isActive: entity.isActive,
        },
      });
    } else {
      return await this.prisma.workingHours.create({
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
  }
}
