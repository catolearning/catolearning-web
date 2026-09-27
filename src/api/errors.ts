// The one error type services throw, whether the failure came from the mock
// database or (later) a real HTTP response — so UI code only ever has to
// handle ApiError.
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404;
