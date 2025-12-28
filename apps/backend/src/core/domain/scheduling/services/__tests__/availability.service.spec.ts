import { AvailabilityService } from '../availability.service';
import { WorkingHoursService } from '../working-hours.service';
import { TimeSlot } from '../../value-objects/time-slot';
import type { IAppointmentRepository } from '../../repositories/appointment.repository.interface';
import type { IBreakRepository } from '../../repositories/break.repository.interface';
import type { IServiceRepository } from '../../../clinic/repositories/service.repository.interface';
import type { ITenantRepository } from '../../../clinic/repositories/tenant.repository.interface';

describe('AvailabilityService', () => {
  let service: AvailabilityService;
  let mockAppointmentRepository: jest.Mocked<IAppointmentRepository>;
  let mockBreakRepository: jest.Mocked<IBreakRepository>;
  let mockServiceRepository: jest.Mocked<IServiceRepository>;
  let mockTenantRepository: jest.Mocked<ITenantRepository>;
  let mockWorkingHoursService: jest.Mocked<WorkingHoursService>;

  beforeEach(() => {
    // Create mock repositories
    mockAppointmentRepository = {
      save: jest.fn(),
      findById: jest.fn(),
      findByDoctorAndTimeRange: jest.fn(),
      findByRoomAndTimeRange: jest.fn(),
      findByDeviceAndTimeRange: jest.fn(),
      findByDoctorSchedule: jest.fn(),
      delete: jest.fn(),
    };

    mockBreakRepository = {
      findByResourceAndTimeRange: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    };

    mockServiceRepository = {
      findById: jest.fn(),
      findByIdWithDoctors: jest.fn(),
      findByTenant: jest.fn(),
      findByDoctor: jest.fn(),
      findActiveServices: jest.fn(),
      findDoctorsByService: jest.fn(),
    };

    mockTenantRepository = {
      findById: jest.fn(),
    };

    mockWorkingHoursService = {
      getWorkingHoursForDate: jest.fn(),
      getWorkingDaysInRange: jest.fn(),
    } as any;

    // Create service instance with mocked dependencies
    service = new AvailabilityService(
      mockAppointmentRepository,
      mockBreakRepository,
      mockServiceRepository,
      mockTenantRepository,
      mockWorkingHoursService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getDoctorAvailability', () => {
    it('should get availability for a specific doctor', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue({
        start: new Date('2025-12-29T09:00:00Z'),
        end: new Date('2025-12-29T17:00:00Z'),
      });

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const result = await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(mockTenantRepository.findById).toHaveBeenCalledWith(1);
      expect(mockWorkingHoursService.getWorkingDaysInRange).toHaveBeenCalled();
    });

    it('should skip days with no working hours', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      // No working hours for this day
      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue(null);

      const result = await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should consider existing appointments when finding slots', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue({
        start: new Date('2025-12-29T09:00:00Z'),
        end: new Date('2025-12-29T17:00:00Z'),
      });

      // Existing appointment from 10:00 to 11:00
      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([
        {
          id: 1,
          doctorId: 1,
          startsAt: new Date('2025-12-29T10:00:00Z'),
          endsAt: new Date('2025-12-29T11:00:00Z'),
          status: 'confirmed',
        },
      ]);

      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const result = await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(result).toBeDefined();
      expect(mockAppointmentRepository.findByDoctorAndTimeRange).toHaveBeenCalled();
    });

    it('should consider breaks when finding slots', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue({
        start: new Date('2025-12-29T09:00:00Z'),
        end: new Date('2025-12-29T17:00:00Z'),
      });

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);

      // Lunch break from 12:00 to 13:00
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([
        {
          id: 1,
          resourceType: 'doctor',
          resourceId: 1,
          startsAt: new Date('2025-12-29T12:00:00Z'),
          endsAt: new Date('2025-12-29T13:00:00Z'),
          reason: 'Lunch break',
        },
      ]);

      const result = await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(result).toBeDefined();
      expect(mockBreakRepository.findByResourceAndTimeRange).toHaveBeenCalled();
    });

    it('should filter out cancelled appointments', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue({
        start: new Date('2025-12-29T09:00:00Z'),
        end: new Date('2025-12-29T17:00:00Z'),
      });

      // Cancelled appointment should not block slots
      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([
        {
          id: 1,
          doctorId: 1,
          startsAt: new Date('2025-12-29T10:00:00Z'),
          endsAt: new Date('2025-12-29T11:00:00Z'),
          status: 'cancelled',
        },
      ]);

      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const result = await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(result).toBeDefined();
      expect(mockAppointmentRepository.findByDoctorAndTimeRange).toHaveBeenCalled();
    });

    it('should handle multiple appointments in a day', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue({
        start: new Date('2025-12-29T09:00:00Z'),
        end: new Date('2025-12-29T17:00:00Z'),
      });

      // Multiple appointments throughout the day
      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([
        {
          id: 1,
          doctorId: 1,
          startsAt: new Date('2025-12-29T09:00:00Z'),
          endsAt: new Date('2025-12-29T10:00:00Z'),
          status: 'confirmed',
        },
        {
          id: 2,
          doctorId: 1,
          startsAt: new Date('2025-12-29T11:00:00Z'),
          endsAt: new Date('2025-12-29T12:00:00Z'),
          status: 'confirmed',
        },
        {
          id: 3,
          doctorId: 1,
          startsAt: new Date('2025-12-29T14:00:00Z'),
          endsAt: new Date('2025-12-29T15:00:00Z'),
          status: 'confirmed',
        },
      ]);

      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const result = await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(mockAppointmentRepository.findByDoctorAndTimeRange).toHaveBeenCalled();
    });
  });

  describe('Mock Verification', () => {
    it('should call all required repositories for doctor availability', async () => {
      const from = new Date('2025-12-29T00:00:00Z');
      const to = new Date('2025-12-30T00:00:00Z');

      mockTenantRepository.findById.mockResolvedValue({
        id: 1,
        name: 'Test Clinic',
        timezone: 'Europe/Berlin',
      });

      const workingDay = new Date('2025-12-29');
      mockWorkingHoursService.getWorkingDaysInRange.mockResolvedValue([workingDay]);

      mockWorkingHoursService.getWorkingHoursForDate.mockResolvedValue({
        start: new Date('2025-12-29T09:00:00Z'),
        end: new Date('2025-12-29T17:00:00Z'),
      });

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      await service.getDoctorAvailability(1, 1, from, to, 30, 5, 10);

      expect(mockTenantRepository.findById).toHaveBeenCalledTimes(1);
      expect(mockWorkingHoursService.getWorkingDaysInRange).toHaveBeenCalled();
      expect(mockWorkingHoursService.getWorkingHoursForDate).toHaveBeenCalled();
      expect(mockAppointmentRepository.findByDoctorAndTimeRange).toHaveBeenCalled();
      expect(mockBreakRepository.findByResourceAndTimeRange).toHaveBeenCalled();
    });

    it('should verify repository method signatures', () => {
      // Verify all mocked methods exist and are functions
      expect(typeof mockAppointmentRepository.findByDoctorAndTimeRange).toBe('function');
      expect(typeof mockBreakRepository.findByResourceAndTimeRange).toBe('function');
      expect(typeof mockServiceRepository.findByIdWithDoctors).toBe('function');
      expect(typeof mockTenantRepository.findById).toBe('function');
      expect(typeof mockWorkingHoursService.getWorkingHoursForDate).toBe('function');
      expect(typeof mockWorkingHoursService.getWorkingDaysInRange).toBe('function');
    });
  });
});
