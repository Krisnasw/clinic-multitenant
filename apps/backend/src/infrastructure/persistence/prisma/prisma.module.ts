import { Module, Global } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AppointmentRepository } from './repositories/appointment.repository';
import { WorkingHoursRepository } from './repositories/working-hours.repository';
import { BreakRepository } from './repositories/break.repository';
import { ConfigService } from '../../config';

export const APPOINTMENT_REPOSITORY = 'APPOINTMENT_REPOSITORY';
export const WORKING_HOURS_REPOSITORY = 'WORKING_HOURS_REPOSITORY';
export const BREAK_REPOSITORY = 'BREAK_REPOSITORY';

@Global()
@Module({
  providers: [
    {
      provide: ConfigService,
      useValue: new ConfigService(),
    },
    PrismaService,
    {
      provide: APPOINTMENT_REPOSITORY,
      useClass: AppointmentRepository,
    },
    {
      provide: WORKING_HOURS_REPOSITORY,
      useClass: WorkingHoursRepository,
    },
    {
      provide: BREAK_REPOSITORY,
      useClass: BreakRepository,
    },
  ],
  exports: [
    ConfigService,
    PrismaService,
    APPOINTMENT_REPOSITORY,
    WORKING_HOURS_REPOSITORY,
    BREAK_REPOSITORY,
  ],
})
export class PrismaModule {}
