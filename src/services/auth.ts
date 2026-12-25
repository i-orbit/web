import { AUTHORIZATION_BASE_URL, resetSession } from '@/services/oauth';
import { encryptPassword } from '@/utils/crypto';

export interface LoginParams {
    username: string;
    password: string;
    newPassword?: string;
    captchaId: string;
    captchaX: number;
    forcedReplacement?: boolean;
}

interface ProblemDetails {
    code?: string;
    message?: string;
    detail?: string;
    title?: string;
}

const ERROR_MESSAGES: Record<string, string> = {
    INVALID_CREDENTIALS: '用户名或密码错误',
    USER_NOT_FOUND: '用户名或密码错误',
    CAPTCHA_INVALID: '验证失败，请重新完成拼图验证',
    SESSION_CONFLICT: '该账号已在其他地方登录',
    ACCOUNT_LOCKED: '账号已锁定',
    ACCOUNT_DISABLED: '账号已禁用',
    ACCOUNT_EXPIRED: '账号已过期',
    CREDENTIALS_EXPIRED: '登录凭证已过期',
    TENANT_NOT_FOUND: '租户不存在',
    TENANT_REQUIRED: '账号未绑定租户',
    TENANT_DISABLED: '租户已禁用',
    TENANT_EXPIRED: '租户授权已过期',
    AUTHENTICATION_SERVICE_UNAVAILABLE: '认证服务暂时不可用',
};

/** Signals that the server verified the temporary password and requires a replacement. */
export class PasswordChangeRequiredError extends Error {}

export class SessionConflictError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'SessionConflictError';
    }
}

/**
 * 滑块验证码校验失败，需要重新完成验证。
 */
export class CaptchaInvalidError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CaptchaInvalidError';
    }
}

/**
 * 登录授权服务器（写入 HttpOnly 登录会话 Cookie）。
 */
export async function login(params: LoginParams): Promise<void> {
    const response = await fetch(`${AUTHORIZATION_BASE_URL}/login`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            username: params.username,
            password: encryptPassword(params.password),
            newPassword: params.newPassword ? encryptPassword(params.newPassword) : undefined,
            platform: 'WEB',
            forcedReplacement: Boolean(params.forcedReplacement),
            captchaId: params.captchaId,
            captchaX: params.captchaX,
        }),
    });

    if (response.ok) {
        return;
    }

    const problem = (await response.json().catch(() => null)) as ProblemDetails | null;
    const code = problem?.code;
    const message =
        problem?.message ||
        problem?.detail ||
        (code && ERROR_MESSAGES[code]) ||
        problem?.title ||
        `登录失败 (${response.status})`;
    if (code === 'CREDENTIALS_EXPIRED') throw new PasswordChangeRequiredError(message);
    if (code === 'SESSION_CONFLICT') {
        throw new SessionConflictError(message);
    }
    if (code === 'CAPTCHA_INVALID') {
        throw new CaptchaInvalidError(message);
    }
    throw new Error(message);
}

/**
 * 退出登录：注销服务端会话并清理本地状态。
 */
export async function logout(): Promise<void> {
    try {
        await fetch(`${AUTHORIZATION_BASE_URL}/logout`, {
            method: 'POST',
            credentials: 'same-origin',
        });
    } catch {
        // 网络异常也要清理本地状态并回到登录页
    } finally {
        resetSession();
        window.location.assign('/login');
    }
}
