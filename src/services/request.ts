import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import {
  clearTokens,
  getAccessToken,
  redirectToLogin,
  silentAuthorization,
} from '@/services/oauth';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

export interface HttpClient {
  get<T>(url: string, params?: object): Promise<T>;
  post<T>(url: string, data?: unknown): Promise<T>;
  put<T>(url: string, data?: unknown): Promise<T>;
  delete<T>(url: string): Promise<T>;
}

let redirectingToLogin = false;

function handleLoginRequired(): void {
  if (redirectingToLogin) {
    return;
  }
  redirectingToLogin = true;
  clearTokens();
  redirectToLogin();
}

function createClient(baseURL: string): HttpClient {
  const instance: AxiosInstance = axios.create({
    baseURL,
    timeout: 20000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor
  instance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = getAccessToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error: AxiosError) => Promise.reject(error),
  );

  // Response interceptor
  instance.interceptors.response.use(
    (response) => response.data,
    async (error: AxiosError) => {
      const config = error.config as RetryableRequestConfig | undefined;
      if (error.response?.status !== 401 || !config || config._retried) {
        return Promise.reject(error);
      }

      // access_token 过期时先尝试用授权服务器的登录会话静默续期，避免整页跳转
      config._retried = true;
      try {
        await silentAuthorization();
        return instance.request(config);
      } catch {
        handleLoginRequired();
        return Promise.reject(error);
      }
    },
  );

  return {
    get: <T>(url: string, params?: object) => instance.get<unknown, T>(url, { params }),
    post: <T>(url: string, data?: unknown) => instance.post<unknown, T>(url, data),
    put: <T>(url: string, data?: unknown) => instance.put<unknown, T>(url, data),
    delete: <T>(url: string) => instance.delete<unknown, T>(url),
  };
}

const iamBaseUrl = import.meta.env.VITE_IAM_BASE_URL || '/iam';
const coreBaseUrl = import.meta.env.VITE_CORE_BASE_URL || '/core';

export const iamClient = createClient(iamBaseUrl);

export const coreClient = createClient(coreBaseUrl);

export const apiClient = createClient(import.meta.env.VITE_API_BASE_URL || '/api');

interface ProblemDetails {
  code?: string;
  detail?: string;
  title?: string;
}

/**
 * 从后端 ProblemDetails 响应中提取可展示的错误信息。
 */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ProblemDetails | undefined;
    return data?.detail || data?.title || error.message;
  }
  return error instanceof Error ? error.message : '操作失败';
}

export default apiClient;
