export interface IWorkingHoursRepository {
  findByDoctorAndWeekday(doctorId: number, weekday: number): Promise<any | null>;
  findByDoctor(doctorId: number): Promise<any[]>;
  findByDoctorIds(doctorIds: number[]): Promise<any[]>;
  save(entity: any): Promise<any>;
}
