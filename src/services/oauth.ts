import { sha256Bytes } from '@/utils/sha256';

const AUTHORIZATION_URL = (import.meta.env.VITE_AUTHORIZATION_URL || '/authorization').replace(
    /\/+$/,
    '',
);

export const AUTHORIZATION_BASE_URL = AUTHORIZATION_URL;

const CLIENT_ID = import.meta.env.VITE_OAUTH_CLIENT_ID || 'orbit-web';

const SCOPE = import.meta.env.VITE_OAUTH_SCOPE || 'orbit';

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const TOKEN_TYPE_KEY = 'token_type';
const EXPIRES_AT_KEY = 'expires_at';
const CODE_VERIFIER_KEY = 'oauth_code_verifier';
const STATE_KEY = 'oauth_state';
const RETURN_TO_KEY = 'oauth_return_to';
const AUTH_NOTICE_KEY = 'orbit.auth.notice';

const LOGIN_PATH = '/login';

const EXPIRY_SKEW_MS = 30 * 1000;

export type AuthNoticeReason = 'expired' | 'session_replaced';

export interface TokenResponse {
    access_token: string;
    refresh_token?: string;
    token_type?: string;
    expires_in?: number;
    scope?: string;
}

/**
 * 需要用户重新登录时抛出，调用方应跳转登录页。
 */
export class LoginRequiredError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'LoginRequiredError';
    }
}

/**
 * 当前登录会话已被其他位置的登录替换。
 */
export class SessionReplacedError extends LoginRequiredError {
    constructor(message = '账号已在其他位置登录') {
        super(message);
        this.name = 'SessionReplacedError';
    }
}

export function getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getAccessTokenExpiresAt(): number | null {
    const value = Number(localStorage.getItem(EXPIRES_AT_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
}

export function isAccessTokenExpired(now = Date.now()): boolean {
    const expiresAt = getAccessTokenExpiresAt();
    return expiresAt !== null && now + EXPIRY_SKEW_MS >= expiresAt;
}

export function isAuthenticated(): boolean {
    return Boolean(getAccessToken()) && !isAccessTokenExpired();
}

export function setAuthNotice(reason: AuthNoticeReason): void {
    try {
        sessionStorage.setItem(AUTH_NOTICE_KEY, reason);
    } catch {
        // sessionStorage 不可用时仅依赖跳转参数
    }
}

export function consumeAuthNotice(): AuthNoticeReason | null {
    try {
        const value = sessionStorage.getItem(AUTH_NOTICE_KEY);
        sessionStorage.removeItem(AUTH_NOTICE_KEY);
        return value === 'expired' || value === 'session_replaced' ? value : null;
    } catch {
        return null;
    }
}

export function clearTokens(): void {
    [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, TOKEN_TYPE_KEY, EXPIRES_AT_KEY].forEach((key) =>
        localStorage.removeItem(key),
    );
}

/**
 * 清理本地登录状态（access_token、PKCE、返回地址）。
 */
export function resetSession(): void {
    clearTokens();
    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(CODE_VERIFIER_KEY);
    sessionStorage.removeItem(RETURN_TO_KEY);
}

function toBase64Url(bytes: Uint8Array): string {
    let binary = '';
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomBytes(byteLength: number): Uint8Array {
    const bytes = new Uint8Array(byteLength);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(bytes);
        return bytes;
    }
    // 极端环境（无 window.crypto）下的兜底；现代浏览器在 HTTP 下同样支持 getRandomValues
    for (let i = 0; i < byteLength; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
    }
    return bytes;
}

function randomBase64Url(byteLength: number): string {
    return toBase64Url(randomBytes(byteLength));
}

let fallbackWarned = false;

async function sha256Base64Url(value: string): Promise<string> {
    const bytes = new TextEncoder().encode(value);

    if (typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined') {
        try {
            const digest = await crypto.subtle.digest('SHA-256', bytes);
            return toBase64Url(new Uint8Array(digest));
        } catch {
            // 部分环境暴露 crypto.subtle 但实际不可用，继续走纯 JS 降级
        }
    }

    if (!fallbackWarned) {
        fallbackWarned = true;
        console.warn('[orbit] Web Crypto API 不可用，PKCE 使用内置 SHA-256 降级实现');
    }
    return toBase64Url(sha256Bytes(bytes));
}

function buildAuthorizationUrl(state: string, codeChallenge: string): string {
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: CLIENT_ID,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        // 取当前系统访问的 host，避免写死 localhost / IP
        redirect_uri: window.location.origin,
    });
    if (SCOPE) {
        params.set('scope', SCOPE);
    }
    return `${AUTHORIZATION_URL}/oauth2/authorize?${params.toString()}`;
}

interface AuthorizationRequest {
    state: string;
    codeVerifier: string;
    codeChallenge: string;
}

async function createAuthorizationRequest(): Promise<AuthorizationRequest> {
    const codeVerifier = randomBase64Url(64);
    const codeChallenge = await sha256Base64Url(codeVerifier);
    return { state: randomBase64Url(32), codeVerifier, codeChallenge };
}

function rememberReturnTo(returnTo: string): void {
    sessionStorage.setItem(RETURN_TO_KEY, returnTo);
}

function resolveReturnTo(returnTo?: string): string {
    if (returnTo) {
        return returnTo;
    }
    const stored = sessionStorage.getItem(RETURN_TO_KEY);
    if (stored) {
        return stored;
    }
    if (window.location.pathname === LOGIN_PATH) {
        return '/';
    }
    return window.location.pathname + window.location.search;
}

/**
 * 记录当前页面，供登录成功后返回。
 */
export function rememberCurrentLocation(): void {
    if (window.location.pathname === LOGIN_PATH) {
        return;
    }
    rememberReturnTo(window.location.pathname + window.location.search);
}

/**
 * 会话已失效时跳转登录页，并保留当前页面作为登录后的返回地址。
 */
export function redirectToLogin(reason?: AuthNoticeReason): void {
    if (reason) {
        setAuthNotice(reason);
    }
    if (window.location.pathname === LOGIN_PATH) {
        return;
    }
    rememberCurrentLocation();
    window.location.assign(LOGIN_PATH);
}

let redirecting = false;

/**
 * 发起 OAuth2 授权码 + PKCE 跳转。
 */
export async function beginAuthorization(returnTo?: string): Promise<void> {
    if (redirecting) {
        return;
    }
    redirecting = true;
    try {
        const { state, codeVerifier, codeChallenge } = await createAuthorizationRequest();

        sessionStorage.setItem(CODE_VERIFIER_KEY, codeVerifier);
        sessionStorage.setItem(STATE_KEY, state);
        rememberReturnTo(resolveReturnTo(returnTo));

        window.location.assign(buildAuthorizationUrl(state, codeChallenge));
    } catch (error) {
        redirecting = false;
        throw error;
    }
}

let exchangePromise: Promise<void> | null = null;

/**
 * 处理授权服务器回调，使用 code + verifier 换取 access_token。
 */
export function completeAuthorization(searchParams: URLSearchParams): Promise<void> {
    if (!exchangePromise) {
        exchangePromise = exchangeCode(searchParams).finally(() => {
            exchangePromise = null;
        });
    }
    return exchangePromise;
}

async function exchangeCode(searchParams: URLSearchParams): Promise<void> {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    if (!code || !state) {
        throw new Error('缺少 OAuth2 回调参数');
    }

    const expectedState = sessionStorage.getItem(STATE_KEY);
    const codeVerifier = sessionStorage.getItem(CODE_VERIFIER_KEY);
    if (!expectedState || !codeVerifier || state !== expectedState) {
        throw new Error('OAuth2 回调校验失败，请重新登录');
    }

    const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: window.location.origin,
        client_id: CLIENT_ID,
        code_verifier: codeVerifier,
    });

    const response = await fetch(`${AUTHORIZATION_URL}/oauth2/token`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
    });

    if (!response.ok) {
        const problem = await response.json().catch(() => null) as
            { message?: string; detail?: string; title?: string; error_description?: string; error?: string } | null;
        throw new Error(
            problem?.message || problem?.detail || problem?.error_description || problem?.title ||
            problem?.error || `换取 access_token 失败 (${response.status})`,
        );
    }

    const token = (await response.json()) as TokenResponse;
    if (!token.access_token) {
        throw new Error('授权服务器未返回 access_token');
    }

    localStorage.setItem(ACCESS_TOKEN_KEY, token.access_token);
    if (token.refresh_token) {
        localStorage.setItem(REFRESH_TOKEN_KEY, token.refresh_token);
    }
    if (token.token_type) {
        localStorage.setItem(TOKEN_TYPE_KEY, token.token_type);
    }
    if (token.expires_in) {
        localStorage.setItem(EXPIRES_AT_KEY, String(Date.now() + token.expires_in * 1000));
    }

    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(CODE_VERIFIER_KEY);
}

let silentPromise: Promise<void> | null = null;

/**
 * 静默续期：带着授权服务器的登录会话 Cookie 走一次授权码流程，不刷新页面。
 * 会话仍有效时换到新的 access_token；会话已失效时抛出 {@link LoginRequiredError}。
 */
export function silentAuthorization(): Promise<void> {
    if (!silentPromise) {
        silentPromise = doSilentAuthorization().finally(() => {
            silentPromise = null;
        });
    }
    return silentPromise;
}

async function doSilentAuthorization(): Promise<void> {
    const { state, codeVerifier, codeChallenge } = await createAuthorizationRequest();
    sessionStorage.setItem(CODE_VERIFIER_KEY, codeVerifier);
    sessionStorage.setItem(STATE_KEY, state);

    let response: Response;
    try {
        response = await fetch(buildAuthorizationUrl(state, codeChallenge), {
            method: 'GET',
            credentials: 'same-origin',
            redirect: 'follow',
            headers: { Accept: 'text/html,application/xhtml+xml' },
        });
    } catch {
        throw new LoginRequiredError('无法连接认证服务器');
    }

    if (!response.ok) {
        throw new LoginRequiredError(`认证服务器返回 ${response.status}`);
    }

    // 授权服务器会 302 回 redirect_uri，最终响应的 URL 上带有 code / state
    const finalUrl = new URL(response.url, window.location.origin);
    const params = finalUrl.searchParams;
    if (params.get('reason') === 'session_replaced') {
        throw new SessionReplacedError();
    }
    const oauthError = params.get('error');
    if (oauthError) {
        throw new LoginRequiredError(params.get('error_description') || oauthError);
    }
    if (!params.get('code') || params.get('state') !== state) {
        throw new LoginRequiredError('登录状态已失效，请重新登录');
    }

    await exchangeCode(params);
    sessionStorage.removeItem(RETURN_TO_KEY);
}

/**
 * 取出登录前的目标路由，并做简单的站内路径校验。
 */
export function consumeReturnTo(defaultPath = '/'): string {
    const value = sessionStorage.getItem(RETURN_TO_KEY);
    sessionStorage.removeItem(RETURN_TO_KEY);
    if (value && value.startsWith('/') && !value.startsWith('//')) {
        return value;
    }
    return defaultPath;
}
