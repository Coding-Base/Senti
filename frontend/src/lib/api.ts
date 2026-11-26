export const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
export const BASE_API_URL = BASE_URL;

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined | null>;
}

export function createApiClient(baseUrl: string, tokenKey: string, loginRedirect: string) {
  async function request<T = any>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const { params, headers, ...restOptions } = options;

    let url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    if (params) {
      const cleanParams = Object.entries(params)
        .filter(([_, value]) => value !== undefined && value !== null)
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
        .join('&');
      if (cleanParams) {
        url += `${url.includes('?') ? '&' : '?'}${cleanParams}`;
      }
    }

    const defaultHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (typeof window !== 'undefined') {
      const token = localStorage.getItem(tokenKey);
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
        if (response.status === 401 && typeof window !== 'undefined') {
          try {
            localStorage.removeItem(tokenKey);
            if (tokenKey === 'access_token') {
              localStorage.removeItem('active_workspace_id');
              localStorage.removeItem('active_brand_id');
            }
          } catch (_) {}
          if (!window.location.pathname.includes(loginRedirect)) {
            window.location.href = loginRedirect;
          }
          throw new Error('Session expired. Redirecting to login.');
        }

        let errorMsg = 'An API error occurred';
        if (data?.error?.message) {
          errorMsg = data.error.message;
        } else if (data?.detail) {
          errorMsg = data.detail;
        } else if (data?.error) {
          errorMsg = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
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

  return {
    get: <T = any>(path: string, options?: RequestOptions) =>
      request<T>(path, { method: 'GET', ...options }),
    post: <T = any>(path: string, body?: any, options?: RequestOptions) =>
      request<T>(path, { method: 'POST', body: JSON.stringify(body), ...options }),
    put: <T = any>(path: string, body?: any, options?: RequestOptions) =>
      request<T>(path, { method: 'PUT', body: JSON.stringify(body), ...options }),
    patch: <T = any>(path: string, body?: any, options?: RequestOptions) =>
      request<T>(path, { method: 'PATCH', body: JSON.stringify(body), ...options }),
    delete: <T = any>(path: string, options?: RequestOptions) =>
      request<T>(path, { method: 'DELETE', ...options }),
  };
}

export const api = createApiClient(BASE_URL, 'access_token', '/login');
export default api;
