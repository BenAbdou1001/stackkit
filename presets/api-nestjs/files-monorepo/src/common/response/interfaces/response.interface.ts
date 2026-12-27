import type { ApiResponse, PaginatedResponse } from '@{{name}}/contracts';

export type IResponseReturn<T> = ApiResponse<T>;

export type IResponsePaginationReturn<T> = PaginatedResponse<T>;
