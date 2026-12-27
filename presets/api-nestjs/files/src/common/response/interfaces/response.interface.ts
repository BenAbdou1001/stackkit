export interface IResponseReturn<T> {
    data: T;
}

export interface IResponsePaginationReturn<T> {
    data: T[];
    total: number;
    page: number;
    pageSize: number;
}
