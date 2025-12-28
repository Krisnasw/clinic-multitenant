# Common Interfaces

This directory contains all shared TypeScript interfaces used across the application.

## Files

### aws.interface.ts
- `IAwsConfig` - AWS configuration interface

### swagger.interface.ts
- `ISwaggerConfigInterface` - Swagger documentation configuration

### doctor.interface.ts
- `CreateDoctorParams` - Parameters for creating a doctor
- `UpdateDoctorParams` - Parameters for updating a doctor

### patient.interface.ts
- `CreatePatientParams` - Parameters for creating a patient
- `UpdatePatientParams` - Parameters for updating a patient

### conflict.interface.ts
- `ConflictResult` - Result of conflict detection for scheduling

### response.interface.ts
- `ApiResponse<T>` - Standard API response wrapper
- `ApiResponseMetadata` - Metadata for API responses
- `PaginationMetadata` - Pagination information
- `PaginationOptions` - Options for pagination
- `ResponseWithMetadata<T>` - Response with metadata wrapper

## Usage

Import interfaces from the index file:

```typescript
import { CreateDoctorParams, UpdateDoctorParams, ApiResponse } from '../common/interfaces';
```

## Guidelines

1. All shared interfaces should be placed in this directory
2. Group related interfaces in the same file
3. Export all interfaces through `index.ts`
4. Use descriptive names that clearly indicate the interface purpose
5. Add JSDoc comments for complex interfaces
