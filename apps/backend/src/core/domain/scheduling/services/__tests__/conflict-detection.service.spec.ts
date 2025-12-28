import { ConflictDetectionService } from '../conflict-detection.service';
import { TimeSlot } from '../../value-objects/time-slot';
import type { IAppointmentRepository } from '../../repositories/appointment.repository.interface';
import type { IBreakRepository } from '../../repositories/break.repository.interface';

describe('ConflictDetectionService', () => {
  let service: ConflictDetectionService;
  let mockAppointmentRepository: jest.Mocked<IAppointmentRepository>;
  let mockBreakRepository: jest.Mocked<IBreakRepository>;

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

    // Create service instance with mocked dependencies
    service = new ConflictDetectionService(
      mockAppointmentRepository,
      mockBreakRepository,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Doctor Conflicts', () => {
    it('should detect overlapping appointments for same doctor', async () => {
      const existingAppointment = {
        id: 1,
        doctorId: 1,
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T10:00:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([existingAppointment]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:30:00Z'),
        new Date('2025-12-29T10:30:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
      );

      expect(result.hasConflict).toBe(true);
      expect(result.conflictType).toBe('doctor');
      expect(mockAppointmentRepository.findByDoctorAndTimeRange).toHaveBeenCalled();
    });

    it('should not detect conflict when appointments do not overlap', async () => {
      const existingAppointment = {
        id: 1,
        doctorId: 1,
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T10:00:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([existingAppointment]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      // New appointment starts exactly when previous ends (closed-open interval)
      const timeSlot = new TimeSlot(
        new Date('2025-12-29T10:00:00Z'),
        new Date('2025-12-29T11:00:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
      );

      expect(result.hasConflict).toBe(false);
    });

    it('should handle edge case: same start and end time', async () => {
      const existingAppointment = {
        id: 1,
        doctorId: 1,
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T10:00:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([existingAppointment]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      // Appointment ending exactly when existing starts
      const timeSlot = new TimeSlot(
        new Date('2025-12-29T08:00:00Z'),
        new Date('2025-12-29T09:00:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
      );

      expect(result.hasConflict).toBe(false);
    });
  });

  describe('Buffer Time Conflicts', () => {
    it('should detect conflict when buffer time overlaps', async () => {
      const existingAppointment = {
        id: 1,
        doctorId: 1,
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T09:30:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([existingAppointment]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:30:00Z'),
        new Date('2025-12-29T10:00:00Z'),
      );

      const serviceConfig = {
        id: 1,
        durationMin: 30,
        bufferBeforeMin: 5,
        bufferAfterMin: 10,
      };

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
        serviceConfig,
      );

      // Should conflict because existing appointment needs 10 min buffer after
      expect(result.hasConflict).toBe(true);
    });

    it('should not conflict when buffer time is respected', async () => {
      const existingAppointment = {
        id: 1,
        doctorId: 1,
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T09:30:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([existingAppointment]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      // Start 15 minutes after existing ends (more than 10 min buffer)
      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:45:00Z'),
        new Date('2025-12-29T10:15:00Z'),
      );

      const serviceConfig = {
        id: 1,
        durationMin: 30,
        bufferBeforeMin: 5,
        bufferAfterMin: 10,
      };

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
        serviceConfig,
      );

      expect(result.hasConflict).toBe(false);
    });
  });

  describe('Room Conflicts', () => {
    it('should detect overlapping appointments for same room', async () => {
      const existingAppointment = {
        id: 1,
        roomId: 1,
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T10:00:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([existingAppointment]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:30:00Z'),
        new Date('2025-12-29T10:30:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
      );

      expect(result.hasConflict).toBe(true);
      expect(result.conflictType).toBe('room');
    });
  });

  describe('Break Conflicts', () => {
    it('should detect conflict when appointment overlaps with doctor break', async () => {
      const doctorBreak = {
        id: 1,
        resourceType: 'doctor' as const,
        resourceId: 1,
        startsAt: new Date('2025-12-29T12:00:00Z'),
        endsAt: new Date('2025-12-29T13:00:00Z'),
        reason: 'Lunch break',
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([doctorBreak]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T12:30:00Z'),
        new Date('2025-12-29T13:30:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [], // deviceIds
        timeSlot,
      );

      expect(result.hasConflict).toBe(true);
      expect(result.conflictType).toBe('break');
    });
  });

  describe('Device Conflicts', () => {
    it('should detect conflict when device is already in use', async () => {
      const existingAppointment = {
        id: 1,
        appointment_devices: [{ device_id: 1 }],
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T10:00:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByDeviceAndTimeRange.mockResolvedValue([existingAppointment]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:30:00Z'),
        new Date('2025-12-29T10:30:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [1], // deviceIds
        timeSlot,
      );

      expect(result.hasConflict).toBe(true);
      expect(result.conflictType).toBe('device');
    });

    it('should not conflict when different devices are used', async () => {
      const existingAppointment = {
        id: 1,
        appointment_devices: [{ device_id: 2 }],
        startsAt: new Date('2025-12-29T09:00:00Z'),
        endsAt: new Date('2025-12-29T10:00:00Z'),
      };

      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByDeviceAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:30:00Z'),
        new Date('2025-12-29T10:30:00Z'),
      );

      const result = await service.checkConflicts(
        1, // tenantId
        1, // doctorId
        1, // roomId
        [1], // deviceIds - different device
        timeSlot,
      );

      expect(result.hasConflict).toBe(false);
    });
  });

  describe('Mock Verification', () => {
    it('should verify repository methods were called', async () => {
      mockAppointmentRepository.findByDoctorAndTimeRange.mockResolvedValue([]);
      mockAppointmentRepository.findByRoomAndTimeRange.mockResolvedValue([]);
      mockBreakRepository.findByResourceAndTimeRange.mockResolvedValue([]);

      const timeSlot = new TimeSlot(
        new Date('2025-12-29T09:00:00Z'),
        new Date('2025-12-29T10:00:00Z'),
      );

      await service.checkConflicts(1, 1, 1, [], timeSlot);

      expect(mockAppointmentRepository.findByDoctorAndTimeRange).toHaveBeenCalled();
      expect(mockAppointmentRepository.findByRoomAndTimeRange).toHaveBeenCalled();
      expect(mockBreakRepository.findByResourceAndTimeRange).toHaveBeenCalled();
    });
  });
});
