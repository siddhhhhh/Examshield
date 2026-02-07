/**
 * API Client Service
 * 
 * Centralized HTTP client for backend API communication.
 * Handles authentication headers, error handling, and response parsing.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
const API_PREFIX = '/api/v1';

export interface ApiResponse<T = any> {
  statusCode: number;
  data: T;
  message: string;
  success: boolean;
}

export interface ApiError {
  statusCode: number;
  message: string;
  success: false;
}

/**
 * Get stored access token from localStorage
 */
export const getAccessToken = (): string | null => {
  return localStorage.getItem('accessToken');
};

/**
 * Store access token in localStorage
 */
export const setAccessToken = (token: string): void => {
  localStorage.setItem('accessToken', token);
};

/**
 * Remove access token from localStorage
 */
export const removeAccessToken = (): void => {
  localStorage.removeItem('accessToken');
};

/**
 * Get stored refresh token from localStorage
 */
export const getRefreshToken = (): string | null => {
  return localStorage.getItem('refreshToken');
};

/**
 * Store refresh token in localStorage
 */
export const setRefreshToken = (token: string): void => {
  localStorage.setItem('refreshToken', token);
};

/**
 * Remove refresh token from localStorage
 */
export const removeRefreshToken = (): void => {
  localStorage.removeItem('refreshToken');
};

/**
 * Clear all auth tokens
 */
export const clearAuthTokens = (): void => {
  removeAccessToken();
  removeRefreshToken();
};

/**
 * Build full API URL
 */
const buildUrl = (endpoint: string): string => {
  // Remove leading slash if present to avoid double slashes
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  // Ensure API_PREFIX doesn't have trailing slash and cleanEndpoint doesn't have leading slash
  const base = API_PREFIX.endsWith('/') ? API_PREFIX.slice(0, -1) : API_PREFIX;
  return `${API_BASE_URL}${base}/${cleanEndpoint}`;
};

/**
 * Parse response and handle errors
 */
const handleResponse = async <T>(response: Response): Promise<ApiResponse<T>> => {
  const contentType = response.headers.get('content-type');
  const isJson = contentType?.includes('application/json');

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    
    if (isJson) {
      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorData.error || errorMessage;
      } catch {
        // If JSON parsing fails, use default message
      }
    }

    // Handle 401 Unauthorized - token expired or invalid
    if (response.status === 401) {
      console.log("[API] 401 Unauthorized - clearing tokens and redirecting to login");
      clearAuthTokens();
      // Redirect to login if not already there
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    const error: ApiError = {
      statusCode: response.status,
      message: errorMessage,
      success: false,
    };
    throw error;
  }

  if (!isJson) {
    throw new Error('Response is not JSON');
  }

  const data = await response.json();
  
  // Backend returns ApiResponse format: { statusCode, data, message, success }
  return data as ApiResponse<T>;
};

/**
 * Extended RequestInit to support skipAuth flag
 */
export interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
}

/**
 * Make API request with authentication
 */
const apiRequest = async <T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> => {
  const { skipAuth = false, ...fetchOptions } = options;
  const token = getAccessToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...fetchOptions.headers,
  };

  // Add Authorization header ONLY if token exists AND skipAuth is false
  // Public endpoints (login, register) should NOT have auth headers
  if (token && !skipAuth) {
    headers['Authorization'] = `Bearer ${token}`;
    console.log(`[API] Request to ${endpoint}: Authorization header attached`);
  } else if (skipAuth) {
    console.log(`[API] Request to ${endpoint}: Public endpoint, skipping auth header`);
  } else {
    console.log(`[API] Request to ${endpoint}: No token available, no auth header`);
  }

  const config: RequestInit = {
    ...fetchOptions,
    headers,
    // Only include credentials for protected endpoints (not public login/register)
    // Public endpoints don't need credentials and cause CORS issues with wildcard origins
    credentials: skipAuth ? 'omit' : 'include',
  };

  const url = buildUrl(endpoint);
  
  try {
    const response = await fetch(url, config);
    return await handleResponse<T>(response);
  } catch (error) {
    if (error instanceof Error) {
      throw {
        statusCode: 0,
        message: error.message || 'Network error',
        success: false,
      } as ApiError;
    }
    throw error;
  }
};

/**
 * API Client Methods
 */
export const api = {
  /**
   * GET request
   */
  get: <T>(endpoint: string, options?: ApiRequestOptions): Promise<ApiResponse<T>> => {
    return apiRequest<T>(endpoint, { ...options, method: 'GET' });
  },

  /**
   * POST request
   */
  post: <T>(endpoint: string, body?: any, options?: ApiRequestOptions): Promise<ApiResponse<T>> => {
    return apiRequest<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  /**
   * PUT request
   */
  put: <T>(endpoint: string, body?: any, options?: ApiRequestOptions): Promise<ApiResponse<T>> => {
    return apiRequest<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  /**
   * PATCH request
   */
  patch: <T>(endpoint: string, body?: any, options?: ApiRequestOptions): Promise<ApiResponse<T>> => {
    return apiRequest<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  /**
   * DELETE request
   */
  delete: <T>(endpoint: string, options?: ApiRequestOptions): Promise<ApiResponse<T>> => {
    return apiRequest<T>(endpoint, { ...options, method: 'DELETE' });
  },
};

export default api;
