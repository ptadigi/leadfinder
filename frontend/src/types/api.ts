export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface ApiError {
  error: string;
  code?: string;
  message?: string;
}

export interface ApiResponse<T> {
  data: T;
}
