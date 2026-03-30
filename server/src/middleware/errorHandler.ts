import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';

// Global error handling middleware for Express
export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
) => {
  const statusCode = err instanceof AppError ? err.statusCode : 500;

  // Create a standard error response payload
  const errorResponse = {
    success: false,
    error: {
      message: err.message || 'Internal Server Error',
      statusCode,
      path: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString(),
      // Send stack trace only in development
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    },
  };

  // Log to console for backend debugging
  logger.error('errorHandler', `${req.method} ${req.originalUrl} >> ${err.message}`);

  res.status(statusCode).json(errorResponse);
};
