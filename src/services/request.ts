import { message } from 'antd';
import axios, { type AxiosError, type AxiosRequestConfig, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import {
    clearTokens,
    getAccessToken,
    getAccessTokenExpiresAt,
    isAccessTokenExpired,
    redirectToLogin,
    SessionReplacedError,
    silentAuthorization,
    type AuthNoticeReason,
} from '@/services/oauth';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retried?: boolean;
}

interface ProblemDetails {
    code?: string;
    message?: string;
    detail?: string;
    title?: string;
}

type RequestOptions = Pick<AxiosRequestConfig, 'signal' | 'timeout' | 'responseType' | 'headers'>;

export interface HttpClient {
    get<T>(url: string, params?: object, options?: RequestOptions): Promise<T>;
    post<T>(url: string, data?: unknown, options?: RequestOptions): Promise<T>;
    put<T>(url: string, data?: unknown, options?: RequestOptions): Promise<T>;
    delete<T>(url: string): Promise<T>;
}

/**
 * 响应拦截器已把 AxiosResponse 解包为 response.data，
 * 这里将 axios 的返回类型收敛为业务声明的响应类型。
 */
function unwrapResponse<T>(request: Promise<unknown>): Promise<T> {
    return request as Promise<T>;
}

let redirectingToLogin = false;

/**
 * 后端认证失败的稳定错误码。旧版本后端会把无效 token 映射为 400，
 * 这里同时兼容，避免升级期间仍然无法触发重新登录。
 */
const AUTHENTICATION_ERROR_CODES = new Set([
    'AUTHENTICATION_REQUIRED',
    'AUTHENTICATION_FAILED',
    'OAUTH2_AUTHENTICATION_ERROR',
    'CREDENTIALS_EXPIRED',
]);

function isAuthenticationFailure(error: AxiosError): boolean {
    if (error.response?.status === 401) {
        return true;
    }
    if (error.response?.status === 400) {
        const code = (error.response.data as ProblemDetails | undefined)?.code;
        return code !== undefined && AUTHENTICATION_ERROR_CODES.has(code);
    }
    return false;
}

function resolveAuthNoticeReason(renewError: unknown, wasTokenExpired: boolean): AuthNoticeReason {
    if (renewError instanceof SessionReplacedError) {
        return 'session_replaced';
    }
    // token 尚未到期却被服务端拒绝，通常是被其他位置的登录挤下线
    if (!wasTokenExpired && getAccessTokenExpiresAt() !== null) {
        return 'session_replaced';
    }
    return 'expired';
}

function handleLoginRequired(reason: AuthNoticeReason = 'expired'): void {
    if (redirectingToLogin) {
        return;
    }
    redirectingToLogin = true;
    clearTokens();
    redirectToLogin(reason);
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
            if (!isAuthenticationFailure(error) || !config) {
                return Promise.reject(error);
            }

            // 已续期重试过仍然认证失败，不再循环，直接要求重新登录
            if (config._retried) {
                handleLoginRequired('expired');
                return Promise.reject(error);
            }

            // access_token 过期时先尝试用授权服务器的登录会话静默续期，避免整页跳转
            const wasTokenExpired = isAccessTokenExpired();
            config._retried = true;
            try {
                await silentAuthorization();
                return instance.request(config);
            } catch (renewError) {
                handleLoginRequired(resolveAuthNoticeReason(renewError, wasTokenExpired));
                return Promise.reject(error);
            }
        },
    );

    return {
        get: <T>(url: string, params?: object, options?: RequestOptions) =>
            unwrapResponse<T>(instance.get<unknown>(url, { ...options, params })),
        post: <T>(url: string, data?: unknown, options?: RequestOptions) =>
            unwrapResponse<T>(instance.post<unknown>(url, data, options)),
        put: <T>(url: string, data?: unknown, options?: RequestOptions) =>
            unwrapResponse<T>(instance.put<unknown>(url, data, options)),
        delete: <T>(url: string) => unwrapResponse<T>(instance.delete<unknown>(url)),
    };
}

const iamBaseUrl = import.meta.env.VITE_IAM_BASE_URL || '/iam';
const coreBaseUrl = import.meta.env.VITE_CORE_BASE_URL || '/core';

export const iamClient = createClient(iamBaseUrl);

export const orchestratorClient = createClient(import.meta.env.VITE_ORCHESTRATOR_BASE_URL || '/orchestrator');

export const messageClient = createClient(import.meta.env.VITE_MESSAGE_BASE_URL || '/message');

export const coreClient = createClient(coreBaseUrl);

export const apiClient = createClient(import.meta.env.VITE_API_BASE_URL || '/api');

/**
 * Returns the display message for a request or client error.
 */
export function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as ProblemDetails | undefined;
        return data?.message || data?.detail || data?.title || error.message;
    }
    return error instanceof Error ? error.message : '操作失败';
}

/**
 * Displays a request failure to the user.
 * @param error The failure caught by the caller.
 * @returns Nothing.
 */
export function showRequestError(error: unknown): void {
    void message.error(getErrorMessage(error));
}

export default apiClient;
