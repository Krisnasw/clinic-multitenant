import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppointmentsController } from './controllers/appointments.controller';
import { AvailabilityController } from './controllers/availability.controller';
import { DoctorsController } from './controllers/doctors.controller';
import { PatientsController } from './controllers/patients.controller';
import { AuthController } from './controllers/auth.controller';
import { PrismaModule } from '../persistence/prisma/prisma.module';
import { ConfigService } from '../config/config.service';
import { AppointmentApplicationService } from '../../core/application/services/appointment.service';
import { DoctorService } from '../../core/application/services/doctor.service';
import { PatientService } from '../../core/application/services/patient.service';
import { AuthService } from '../../core/application/services/auth.service';
import { AppointmentRepository } from '../persistence/prisma/repositories/appointment.repository';
import { DoctorRepository } from '../persistence/prisma/repositories/doctor.repository';
import { PatientRepository } from '../persistence/prisma/repositories/patient.repository';
import { ServiceRepository } from '../persistence/prisma/repositories/service.repository';
import { TenantRepository } from '../persistence/prisma/repositories/tenant.repository';
import { WorkingHoursRepository } from '../persistence/prisma/repositories/working-hours.repository';
import { ConflictDetectionService } from '../../core/domain/scheduling/services/conflict-detection.service';
import { ValidationService } from '../../core/domain/scheduling/services/validation.service';
import { AvailabilityService } from '../../core/domain/scheduling/services/availability.service';
import { WorkingHoursService } from '../../core/domain/scheduling/services/working-hours.service';
import { BreakRepository } from '../persistence/prisma/repositories/break.repository';
import { ServicesController } from './controllers/service.controller';
import { ClinicServiceService } from 'src/core/application/services/clinic-service.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

const APPOINTMENT_REPOSITORY = 'IAppointmentRepository';
const BREAK_REPOSITORY = 'IBreakRepository';
const DOCTOR_REPOSITORY = 'IDoctorRepository';
const PATIENT_REPOSITORY = 'IPatientRepository';
const SERVICE_REPOSITORY = 'IServiceRepository';
const TENANT_REPOSITORY = 'ITenantRepository';
const WORKING_HOURS_REPOSITORY = 'IWorkingHoursRepository';

@Module({
  imports: [
    PrismaModule,
    NestConfigModule.forRoot(),
    PassportModule,
    JwtModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        secret: configService.jwt.secret,
        signOptions: { expiresIn: configService.jwt.expiresIn },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [
    AppointmentsController,
    AvailabilityController,
    DoctorsController,
    PatientsController,
    ServicesController,
    AuthController,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    JwtStrategy,
    AuthService,
    {
      provide: APPOINTMENT_REPOSITORY,
      useClass: AppointmentRepository,
    },
    {
      provide: BREAK_REPOSITORY,
      useClass: BreakRepository,
    },
    {
      provide: DOCTOR_REPOSITORY,
      useClass: DoctorRepository,
    },
    {
      provide: PATIENT_REPOSITORY,
      useClass: PatientRepository,
    },
    {
      provide: SERVICE_REPOSITORY,
      useClass: ServiceRepository,
    },
    {
      provide: TENANT_REPOSITORY,
      useClass: TenantRepository,
    },
    {
      provide: WORKING_HOURS_REPOSITORY,
      useClass: WorkingHoursRepository,
    },
    {
      provide: WorkingHoursService,
      useFactory: (workingHoursRepo) => {
        return new WorkingHoursService(workingHoursRepo);
      },
      inject: [WORKING_HOURS_REPOSITORY],
    },
    {
      provide: ValidationService,
      useFactory: (workingHoursRepo, tenantRepo) => {
        return new ValidationService(workingHoursRepo, tenantRepo);
      },
      inject: [WORKING_HOURS_REPOSITORY, TENANT_REPOSITORY],
    },
    {
      provide: ConflictDetectionService,
      useFactory: (appointmentRepo, breakRepo) => {
        return new ConflictDetectionService(appointmentRepo, breakRepo);
      },
      inject: [APPOINTMENT_REPOSITORY, BREAK_REPOSITORY],
    },
    {
      provide: AvailabilityService,
      useFactory: (appointmentRepo, breakRepo, serviceRepo, tenantRepo, workingHoursService) => {
        return new AvailabilityService(
          appointmentRepo,
          breakRepo,
          serviceRepo,
          tenantRepo,
          workingHoursService,
        );
      },
      inject: [
        APPOINTMENT_REPOSITORY,
        BREAK_REPOSITORY,
        SERVICE_REPOSITORY,
        TENANT_REPOSITORY,
        WorkingHoursService,
      ],
    },
    {
      provide: AppointmentApplicationService,
      useFactory: (appointmentRepo, serviceRepo, conflictService, validationService) => {
        return new AppointmentApplicationService(
          appointmentRepo,
          serviceRepo,
          conflictService,
          validationService,
        );
      },
      inject: [
        APPOINTMENT_REPOSITORY,
        SERVICE_REPOSITORY,
        ConflictDetectionService,
        ValidationService,
      ],
    },
    {
      provide: DoctorService,
      useFactory: (doctorRepo) => {
        return new DoctorService(doctorRepo);
      },
      inject: [DOCTOR_REPOSITORY],
    },
    {
      provide: PatientService,
      useFactory: (patientRepo) => {
        return new PatientService(patientRepo);
      },
      inject: [PATIENT_REPOSITORY],
    },
    {
      provide: ClinicServiceService,
      useFactory: (serviceRepo) => {
        return new ClinicServiceService(serviceRepo);
      },
      inject: [SERVICE_REPOSITORY],
    },
  ],
})
export class HttpModule {}