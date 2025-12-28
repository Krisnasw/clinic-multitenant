export interface ResponseWithMetadata<T> {
  data: T;
  metadata: ApiResponseMetadata;
}

export interface PaginationOptions {
  page: number;
  limit: number;
  total: number;
}

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiResponseMetadata {
  pagination?: PaginationMetadata;
  [key: string]: any;
}

export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  metadata?: ApiResponseMetadata;
  timestamp: string;
}
