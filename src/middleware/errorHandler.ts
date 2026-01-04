import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';

// OpenAI-compatible error format
interface OpenAIError {
  error: {
    message: string;
    type: string;
    code: string;
    param?: string;
  };
}

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public type: string,
    public code: string,
    message: string,
    public param?: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Log the error
  logger.error('Error occurred:', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  // Zod validation errors
  if (err instanceof ZodError) {
    const errorResponse: OpenAIError = {
      error: {
        message: 'Invalid request parameters',
        type: 'invalid_request_error',
        code: 'validation_error',
        param: err.errors[0]?.path.join('.'),
      },
    };
    res.status(400).json(errorResponse);
    return;
  }

  // Custom application errors
  if (err instanceof AppError) {
    const errorResponse: OpenAIError = {
      error: {
        message: err.message,
        type: err.type,
        code: err.code,
        param: err.param,
      },
    };
    res.status(err.statusCode).json(errorResponse);
    return;
  }

  // Anthropic API errors
  if (err.name === 'APIError' || (err as any).status) {
    const status = (err as any).status || 500;
    const errorResponse: OpenAIError = {
      error: {
        message: err.message || 'An error occurred with the Claude API',
        type: 'api_error',
        code: 'anthropic_error',
      },
    };
    res.status(status).json(errorResponse);
    return;
  }

  // Default error response
  const errorResponse: OpenAIError = {
    error: {
      message: 'An unexpected error occurred',
      type: 'internal_server_error',
      code: 'internal_error',
    },
  };
  res.status(500).json(errorResponse);
};
