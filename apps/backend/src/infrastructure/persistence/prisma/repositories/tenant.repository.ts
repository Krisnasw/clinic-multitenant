import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { ITenantRepository } from '../../../../core/domain/clinic/repositories/tenant.repository.interface';

@Injectable()
export class TenantRepository implements ITenantRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: number) {
    return await this.prisma.tenant.findUnique({
      where: { id },
    });
  }
}
