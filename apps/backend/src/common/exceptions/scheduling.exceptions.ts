import { HttpException, HttpStatus } from '@nestjs/common';

export class SchedulingConflictException extends HttpException {
  constructor(
    message: string,
    public readonly conflictType: string,
    public readonly conflictingTime?: { start: Date; end: Date },
    public readonly suggestedAlternatives?: Array<{ start: Date; end: Date }>,
  ) {
    super(
      {
        statusCode: HttpStatus.CONFLICT,
        message,
        error: 'Scheduling Conflict',
        conflictType,
        conflictingTime,
        suggestedAlternatives,
      },
      HttpStatus.CONFLICT,
    );
  }
}

export class WorkingHoursViolationException extends HttpException {
  constructor(
    message: string,
    public readonly requestedTime: { start: Date; end: Date },
    public readonly workingHours?: { start: string; end: string },
  ) {
    super(
      {
        statusCode: HttpStatus.BAD_REQUEST,
        message,
        error: 'Working Hours Violation',
        requestedTime,
        workingHours,
      },
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class BufferTimeViolationException extends HttpException {
  constructor(
    message: string,
    public readonly requiredBuffer: { before: number; after: number },
    public readonly conflictingAppointment?: { start: Date; end: Date },
  ) {
    super(
      {
        statusCode: HttpStatus.BAD_REQUEST,
        message,
        error: 'Buffer Time Violation',
        requiredBuffer,
        conflictingAppointment,
      },
      HttpStatus.BAD_REQUEST,
    );
  }
}

export class InvalidTimeSlotException extends HttpException {
  constructor(message: string) {
    super(
      {
        statusCode: HttpStatus.BAD_REQUEST,
        message,
        error: 'Invalid Time Slot',
      },
      HttpStatus.BAD_REQUEST,
    );
  }
}
