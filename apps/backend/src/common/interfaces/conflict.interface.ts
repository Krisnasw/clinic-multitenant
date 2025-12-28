export interface ConflictResult {
  hasConflict: boolean;
  conflictType?: 'doctor' | 'room' | 'device' | 'break';
  conflictingAppointmentId?: number;
  message?: string;
}
