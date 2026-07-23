export const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { params, headers, ...restOptions } = options;

  // Build URL with query params
  let url = `${BASE_URL}${path}`;
  if (params) {
    const cleanParams = Object.entries(params)
      .filter(([_, value]) => value !== undefined)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
      .join('&');
    if (cleanParams) {
      url += `?${cleanParams}`;
    }
  }

  // Build Headers
  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // Attach token from localStorage if present
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      defaultHeaders['Authorization'] = `Bearer ${token}`;
    }
  }

  const mergedHeaders = { ...defaultHeaders, ...headers };

  try {
    const response = await fetch(url, {
      headers: mergedHeaders,
      ...restOptions,
    });

    if (response.status === 204) {
      return {} as T;
    }

    const data = await response.json();

    if (!response.ok) {
      // Handle token expiration — redirect to login
      if (response.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('access_token');
        localStorage.removeItem('active_workspace_id');
        window.location.href = '/login';
        throw new Error('Session expired. Redirecting to login.');
      }
      // Map DRF error format or fallback
      let errorMsg = 'An API error occurred';
      if (data?.error?.message) {
        errorMsg = data.error.message;
      } else if (data?.detail) {
        errorMsg = data.detail;
      } else if (typeof data === 'object' && data !== null) {
        const errorList: string[] = [];
        for (const [key, val] of Object.entries(data)) {
          if (Array.isArray(val)) {
            errorList.push(`${key}: ${val.join(', ')}`);
          } else if (typeof val === 'string') {
            errorList.push(`${key}: ${val}`);
          } else if (typeof val === 'object' && val !== null) {
            errorList.push(`${key}: ${JSON.stringify(val)}`);
          }
        }
        if (errorList.length > 0) {
          errorMsg = errorList.join(' | ');
        }
      }
      throw new Error(errorMsg);
    }

    return data as T;
  } catch (error: any) {
    console.error(`API Request failed for ${path}:`, error);
    throw error;
  }
}

export const api = {
  get: <T = any>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { method: 'GET', ...options }),
  
  post: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    apiRequest<T>(path, { method: 'POST', body: JSON.stringify(body), ...options }),
  
  put: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    apiRequest<T>(path, { method: 'PUT', body: JSON.stringify(body), ...options }),
  
  patch: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    apiRequest<T>(path, { method: 'PATCH', body: JSON.stringify(body), ...options }),
  
  delete: <T = any>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { method: 'DELETE', ...options }),
};

export default api;
