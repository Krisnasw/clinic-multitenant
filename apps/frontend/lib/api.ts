import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Initialize with default tenant
let currentTenantId = '1';

// Set tenant ID dynamically
export const setTenantId = (tenantId: string) => {
  currentTenantId = tenantId;
  api.defaults.headers.common['X-Tenant-Id'] = tenantId;
};

// Request interceptor to ensure X-Tenant-Id and Authorization headers are always present
api.interceptors.request.use(
  (config) => {
    // Ensure X-Tenant-Id header is always set
    if (!config.headers['X-Tenant-Id']) {
      config.headers['X-Tenant-Id'] = currentTenantId;
    }

    // Add Authorization header if token exists (except for auth endpoints)
    const isAuthEndpoint = config.url?.includes('/auth/');
    if (!isAuthEndpoint && typeof window !== 'undefined') {
      const token = localStorage.getItem('access_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If error is 401 and we haven't tried to refresh yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        
        if (!refreshToken) {
          // No refresh token, redirect to login
          if (typeof window !== 'undefined') {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('user');
            window.location.href = '/login';
          }
          return Promise.reject(error);
        }

        // Try to refresh the token
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        });

        const { access_token, refresh_token } = response.data.data;

        // Update tokens in localStorage
        localStorage.setItem('access_token', access_token);
        localStorage.setItem('refresh_token', refresh_token);

        // Update the failed request with new token
        originalRequest.headers.Authorization = `Bearer ${access_token}`;

        // Retry the original request
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed, redirect to login
        if (typeof window !== 'undefined') {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Initialize with default tenant
setTenantId('1');

// Types matching backend response structure
export interface Doctor {
  id: number;
  tenantId: number;
  firstName: string;
  lastName: string;
  email: string;
  specialization: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Patient {
  id: number;
  tenantId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Service {
  id: number;
  tenantId: number;
  name: string;
  description: string | null;
  durationMin: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  requiresRoom: boolean;
  requiresDevice: boolean;
  isActive: boolean;
}

export interface Room {
  id: number;
  tenantId: number;
  name: string;
  roomNumber: string;
  isActive: boolean;
}

export interface AvailableSlot {
  startsAt: string;
  endsAt: string;
  doctorId: number;
  doctorName?: string;
  roomId?: number;
  deviceIds?: number[];
}

export interface Appointment {
  id: number;
  tenantId: number;
  doctorId: number;
  patientId: number;
  serviceId: number;
  roomId: number;
  deviceIds: number[];
  startsAt: string;
  endsAt: string;
  status: string;
  notes?: string;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  doctor?: {
    id: number;
    firstName: string;
    lastName: string;
    specialization: string | null;
  };
  patient?: {
    id: number;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
  };
  service?: {
    id: number;
    name: string;
    durationMin: number;
  };
  room?: {
    id: number;
    name: string;
    roomNumber: string;
  };
}

// API Response wrapper
interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
  path: string;
}

// Auth types
export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  patient: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    tenantId: number;
  };
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dateOfBirth?: string;
}

// API Functions
export const authApi = {
  login: (data: LoginRequest) => api.post<ApiResponse<AuthResponse>>('/auth/login', data),
  register: (data: RegisterRequest) => api.post<ApiResponse<AuthResponse>>('/auth/register', data),
  refresh: (refreshToken: string) => api.post<ApiResponse<{ access_token: string; refresh_token: string }>>('/auth/refresh', { refreshToken }),
};

export const doctorsApi = {
  getAll: () => api.get<ApiResponse<Doctor[]>>('/doctors'),
  getById: (id: number) => api.get<ApiResponse<Doctor>>(`/doctors/${id}`),
  getSchedule: (id: number, from: string, to: string) =>
    api.get<ApiResponse<Appointment[]>>(`/doctors/${id}/schedule`, {
      params: { from, to },
    }),
};

export const patientsApi = {
  getAll: () => api.get<ApiResponse<Patient[]>>('/patients'),
  getById: (id: number) => api.get<ApiResponse<Patient>>(`/patients/${id}`),
};

export const servicesApi = {
  getAll: () => api.get<ApiResponse<Service[]>>('/services'),
  getDoctors: (serviceId: number) => api.get<ApiResponse<Doctor[]>>(`/services/${serviceId}/doctors`),
};

export const availabilityApi = {
  search: (params: {
    serviceId: number;
    from: string;
    to: string;
    doctorId?: number;
    limit?: number;
  }) =>
    api.get<ApiResponse<{
      serviceId: number;
      serviceName: string;
      durationMin: number;
      bufferBeforeMin: number;
      bufferAfterMin: number;
      availableSlots: AvailableSlot[];
      totalSlots: number;
      searchFrom: string;
      searchTo: string;
    }>>('/availability', { params }),
};

export const appointmentsApi = {
  create: (data: {
    doctorId: number;
    patientId: number;
    serviceId: number;
    roomId: number;
    deviceIds: number[];
    startsAt: string;
    endsAt: string;
    notes?: string;
  }) => api.post<ApiResponse<Appointment>>('/appointments', data),
  
  cancel: (id: number) => api.delete(`/appointments/${id}`),
  
  getById: (id: number) => api.get<ApiResponse<Appointment>>(`/appointments/${id}`),
  
  getAll: (params: { doctorId?: number; from: string; to: string }) =>
    api.get<ApiResponse<Appointment[]>>('/appointments', { params }),
};
