import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { TimeSlot } from '../../../../core/domain/scheduling/value-objects/time-slot';
import { IBreakRepository, ResourceType } from '../../../../core/domain/scheduling/repositories/break.repository.interface';

@Injectable()
export class BreakRepository implements IBreakRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByResourceAndTimeRange(
    resourceType: ResourceType,
    resourceId: number,
    tenantId: number,
    timeSlot: TimeSlot,
  ) {
    return await this.prisma.break.findMany({
      where: {
        tenantId,
        resourceType: resourceType as any,
        resourceId,
        startsAt: { lt: timeSlot.end },
        endsAt: { gt: timeSlot.start },
      },
    });
  }

  async save(entity: any) {
    return await this.prisma.$transaction(async (tx) => {
      if (entity.id) {
        return await tx.break.update({
          where: { id: entity.id },
          data: {
            startsAt: entity.startsAt,
            endsAt: entity.endsAt,
            reason: entity.reason,
          },
        });
      } else {
        return await tx.break.create({
          data: {
            tenantId: entity.tenantId,
            resourceType: entity.resourceType as any,
            resourceId: entity.resourceId,
            startsAt: entity.startsAt,
            endsAt: entity.endsAt,
            reason: entity.reason,
          },
        });
      }
    });
  }

  async delete(id: number, tenantId: number) {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.break.deleteMany({
        where: { id, tenantId },
      });

      if (result.count === 0) {
        throw new Error('Break not found');
      }
    });
  }
}
