export interface ConflictResult {
  hasConflict: boolean;
  conflictType?: 'doctor' | 'room' | 'device' | 'break' | 'buffer' | 'working_hours';
  conflictingAppointmentId?: number;
  message?: string;
  conflictingTime?: {
    start: Date;
    end: Date;
  };
  suggestedAlternatives?: Array<{
    start: Date;
    end: Date;
  }>;
  details?: {
    resourceType?: string;
    resourceId?: number;
    bufferRequired?: {
      before: number;
      after: number;
    };
    workingHours?: {
      start: string;
      end: string;
    };
  };
}
