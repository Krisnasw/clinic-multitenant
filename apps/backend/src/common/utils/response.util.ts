import { ApiResponseMetadata, PaginationMetadata, ResponseWithMetadata, PaginationOptions } from '../interfaces';

export class ResponseUtil {
  static paginated<T>(
    data: T[],
    options: PaginationOptions,
    additionalMetadata?: Record<string, any>,
  ): ResponseWithMetadata<T[]> {
    const { page, limit, total } = options;
    const totalPages = Math.ceil(total / limit);

    const paginationMetadata: PaginationMetadata = {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };

    return {
      data,
      metadata: {
        pagination: paginationMetadata,
        ...additionalMetadata,
      },
    };
  }

  static withMetadata<T>(
    data: T,
    metadata: ApiResponseMetadata,
  ): ResponseWithMetadata<T> {
    return {
      data,
      metadata,
    };
  }

  static simple<T>(data: T): T {
    return data;
  }
}
