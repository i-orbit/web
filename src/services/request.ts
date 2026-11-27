import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  clearTokens,
  getAccessToken,
  redirectToLogin,
  silentAuthorization,
} from '@/services/oauth';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
request.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

let redirectingToLogin = false;

function handleLoginRequired(): void {
  if (redirectingToLogin) {
    return;
  }
  redirectingToLogin = true;
  clearTokens();
  redirectToLogin();
}

// Response interceptor
request.interceptors.response.use(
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
      return request(config);
    } catch {
      handleLoginRequired();
      return Promise.reject(error);
    }
  },
);

export default request;
