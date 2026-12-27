export { ApiError } from './api-error'

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}
