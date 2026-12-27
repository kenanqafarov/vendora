export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function badRequest(message: string, details?: unknown, code = "BAD_REQUEST") {
  return new AppError(400, code, message, details);
}

export function unauthorized(message = "Authentication required", code = "UNAUTHORIZED") {
  return new AppError(401, code, message);
}

export function forbidden(message = "Insufficient permissions", code = "FORBIDDEN") {
  return new AppError(403, code, message);
}

export function notFound(message = "Resource not found", code = "NOT_FOUND") {
  return new AppError(404, code, message);
}

export function conflict(message: string, code = "CONFLICT", details?: unknown) {
  return new AppError(409, code, message, details);
}
