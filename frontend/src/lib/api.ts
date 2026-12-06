import { usePaywallStore } from '@/stores/paywallStore';

export const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
if (
  process.env.NODE_ENV === 'production' &&
  typeof window !== 'undefined' &&
  window.location.protocol === 'https:' &&
  BASE_URL.startsWith('http://')
) {
  throw new Error('Insecure NEXT_PUBLIC_API_URL in HTTPS production environment.');
}
export const BASE_API_URL = BASE_URL;

export class ApiError extends Error {
  status: number;
  data?: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export class InsufficientCreditsError extends Error {
  status = 402;
  code = 'INSUFFICIENT_CREDITS';
  requiredCredits: number;
  availableCredits: number;
  action: string;

  constructor(message: string, requiredCredits = 1, availableCredits = 0, action = 'perform this action') {
    super(message);
    this.name = 'InsufficientCreditsError';
    this.requiredCredits = requiredCredits;
    this.availableCredits = availableCredits;
    this.action = action;
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, any>;
  skipAuth?: boolean;
  suppressPaywall?: boolean;
}

export function createApiClient(baseUrl: string, tokenKey: string, loginRedirect: string) {
  async function request<T = any>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const { params, headers, skipAuth, suppressPaywall, ...restOptions } = options;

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

    if (!skipAuth && typeof window !== 'undefined') {
      const token = localStorage.getItem(tokenKey);
      if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
      }
      if (tokenKey === 'access_token') {
        const activeWsId = localStorage.getItem('active_workspace_id');
        if (activeWsId) {
          defaultHeaders['X-Workspace-ID'] = activeWsId;
        }
      }
    }

    const mergedHeaders = { ...defaultHeaders, ...headers };

    try {
      const response = await fetch(url, {
        headers: mergedHeaders,
        ...restOptions,
      });

      const method = String(restOptions.method || 'GET').toUpperCase();
      const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';

      if (response.status === 204) {
        if (isMutating && !skipAuth && tokenKey === 'access_token' && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('senti:mutation-success'));
        }
        return {} as T;
      }

      let data: any = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        if (response.status === 402 || data?.code === 'INSUFFICIENT_CREDITS') {
          const parsedReq = Number(data?.required_credits);
          const parsedAvail = Number(data?.available_credits);
          const reqCr = Number.isFinite(parsedReq) && parsedReq > 0 ? Math.floor(parsedReq) : 1;
          const availCr = Number.isFinite(parsedAvail) && parsedAvail >= 0 ? Math.floor(parsedAvail) : 0;
          const actionStr = String(data?.action || 'perform this action');
          const detailStr = String(
            data?.detail || `Insufficient credits to ${actionStr}. Required: ${reqCr}, Available: ${availCr}.`
          );
          if (!suppressPaywall && typeof window !== 'undefined' && tokenKey === 'access_token') {
            const canUsePersonal = Boolean(data?.can_use_personal_credits);
            const personalAvail = Number(data?.personal_credits_available);
            const alreadyOptedIn =
              String((defaultHeaders as Record<string, string>)['X-Use-Personal-Credits'] || '').toLowerCase() === 'true';

            if (canUsePersonal && !alreadyOptedIn) {
              const accepted = await usePaywallStore.getState().requestPersonalCreditConsent({
                requiredCredits: reqCr,
                availableCredits: availCr,
                action: actionStr,
                detail: detailStr,
                canUsePersonalCredits: true,
                personalCreditsAvailable: Number.isFinite(personalAvail) ? personalAvail : 0,
                workspaceName: String(data?.workspace_name || ''),
              });
              if (accepted) {
                return request<T>(path, {
                  ...options,
                  headers: {
                    ...(options.headers as Record<string, string> | undefined),
                    'X-Use-Personal-Credits': 'true',
                  },
                });
              }
              throw new InsufficientCreditsError(detailStr, reqCr, availCr, actionStr);
            }

            usePaywallStore.getState().openPaywall({
              requiredCredits: reqCr,
              availableCredits: availCr,
              action: actionStr,
              detail: detailStr,
            });
          }
          throw new InsufficientCreditsError(detailStr, reqCr, availCr, actionStr);
        }

        if (!skipAuth && response.status === 401 && typeof window !== 'undefined') {
          try {
            localStorage.removeItem(tokenKey);
            if (tokenKey === 'access_token') {
              localStorage.removeItem('active_brand_id');
              window.dispatchEvent(new CustomEvent('senti:auth-expired'));
            } else if (tokenKey === 'admin_access_token') {
              window.dispatchEvent(new CustomEvent('senti:admin-auth-expired'));
            }
          } catch (_) {}
          if (!window.location.pathname.includes(loginRedirect)) {
            const currentPath = `${window.location.pathname}${window.location.search}`;
            const target =
              tokenKey === 'access_token' && currentPath && currentPath !== loginRedirect
                ? `${loginRedirect}?redirect=${encodeURIComponent(currentPath)}`
                : loginRedirect;
            window.location.href = target;
          }
          throw new ApiError('Session expired. Redirecting to login.', 401, data);
        }

        let errorMsg = `HTTP ${response.status}: An API error occurred`;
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
        throw new ApiError(errorMsg, response.status, data);
      }

      if (isMutating && !skipAuth && tokenKey === 'access_token' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('senti:mutation-success'));
      }

      return data as T;
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        console.error(`API Request failed for ${path}:`, error);
      }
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
