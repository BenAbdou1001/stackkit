// Wire types shared by the apps. Dependency-free.

export interface ApiResponse<T> {
  data: T
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

/** Error body every API error returns. `statusCode` is the app status code, not the HTTP one. */
export interface ApiErrorBody {
  statusCode: number
  statusCodeKey: string
  module: string
  message: string
  metadata?: Record<string, unknown>
  errors?: { path: string; message: string }[]
}
