export interface CreateDoctorParams {
  tenantId: number;
  firstName: string;
  lastName: string;
  email: string;
  specialization?: string;
  isActive?: boolean;
}

export interface UpdateDoctorParams {
  firstName?: string;
  lastName?: string;
  email?: string;
  specialization?: string;
  isActive?: boolean;
}
