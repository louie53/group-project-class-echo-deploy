/**
 * Custom Logger Utility
 * Provides standardized, context-aware logging with timestamps.
 */
export const logger = {
  info: (context: string, message: string, data?: unknown) => {
    const timestamp = new Date().toISOString();
    console.info(`[${timestamp}] INFO [${context}] -> ${message}`, data !== undefined ? data : '');
  },
  warn: (context: string, message: string, data?: unknown) => {
    const timestamp = new Date().toISOString();
    console.warn(`[${timestamp}] WARN [${context}] -> ${message}`, data !== undefined ? data : '');
  },
  error: (context: string, message: string, error?: unknown) => {
    const timestamp = new Date().toISOString();
    console.error(
      `[${timestamp}] ERROR [${context}] -> ${message}`,
      error !== undefined ? error : ''
    );
  },
};
