import axios, { type AxiosResponse } from 'axios';
import { TOKEN_STORAGE_KEY } from '../constants/auth';
import { logger } from '../utils/logger';

const apiClient = axios.create({
  // Use VITE_API_URL if defined (e.g., Prod), otherwise fallback to the relative '/api' handled by Vite proxy (Dev).
  baseURL: (import.meta.env.VITE_API_URL as string) || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- 1. Global Request Interceptor ---
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// --- 2. Global Response Interceptor ---
// We define a generic type to allow TypeScript to understand that the response
// will be unwrapped from the standard AxiosResponse object.
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Automatically unwrap the Axios Response Object to return just the JSON data payload.
    // This removes the need to do `response.data` everywhere in our services.
    return response.data;
  },
  (error) => {
    let errorMessage = 'An unexpected error occurred';

    if (axios.isAxiosError(error)) {
      if (error.response && error.response.data && error.response.data.error) {
        const backendError = error.response.data.error;
        errorMessage = backendError.message;
        logger.error(
          'apiClient -> response interceptor',
          `${backendError.method} ${backendError.path} - ${backendError.statusCode}: ${backendError.message}`
        );
      } else if (error.request) {
        errorMessage = 'No response received from the server. Check your network.';
      } else {
        errorMessage = error.message;
      }

      if (error.response?.status === 401) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } else if (error instanceof Error) {
      errorMessage = error.message;
    }

    return Promise.reject(new Error(errorMessage));
  }
);

export default apiClient;
