import { TimeSlot } from '../value-objects/time-slot';

export enum ResourceType {
  DOCTOR = 'doctor',
  ROOM = 'room',
  DEVICE = 'device',
}

export interface IBreakRepository {
  findByResourceAndTimeRange(
    resourceType: ResourceType,
    resourceId: number,
    tenantId: number,
    timeSlot: TimeSlot,
  ): Promise<any[]>;
  save(entity: any): Promise<any>;
  delete(id: number, tenantId: number): Promise<void>;
}
