import { showRequestError } from '@/services/request';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import CaptchaModal from '@/components/captcha-modal';
import ConfirmDialog from '@/components/confirm-dialog';
import OrbitWordmark from '@/components/orbit-wordmark';
import type { CaptchaAnswer } from '@/components/slider-captcha';
import PasswordSetup from '@/components/password-setup';
import { login, PasswordChangeRequiredError, SessionConflictError } from '@/services/auth';
import {
    beginAuthorization,
    consumeAuthNotice,
    consumeReturnTo,
    isAuthenticated,
    type AuthNoticeReason,
} from '@/services/oauth';
import loginBg from '@/assets/images/login3.jpg';

interface FormErrors {
    loginName?: string;
    password?: string;
}

interface LoginCredentials {
    username: string;
    password: string;
    newPassword?: string;
}

interface PendingLogin extends LoginCredentials {
    captcha: CaptchaAnswer;
}

const AUTH_NOTICE_MESSAGES: Record<AuthNoticeReason, string> = {
    expired: '登录状态已失效，请重新登录。',
    session_replaced: '您的账号已在其他位置登录，当前会话已失效，请重新登录。',
};

function resolveAuthNotice(): AuthNoticeReason | null {
    const params = new URLSearchParams(window.location.search);
    const reasonFromUrl = params.get('reason');
    const reasonFromStorage = consumeAuthNotice();

    let reason: AuthNoticeReason | null = null;
    if (reasonFromUrl === 'session_replaced' || reasonFromStorage === 'session_replaced') {
        reason = 'session_replaced';
    } else if (reasonFromUrl === 'expired' || reasonFromStorage === 'expired') {
        reason = 'expired';
    }

    if (reasonFromUrl) {
        params.delete('reason');
        const query = params.toString();
        window.history.replaceState(
            {},
            '',
            `${window.location.pathname}${query ? `?${query}` : ''}`,
        );
    }
    return reason;
}

export default function Login() {
    const navigate = useNavigate();

    const [setup, setSetup] = useState<PendingLogin>();
    const [loginName, setLoginName] = useState('');
    const [password, setPassword] = useState('');
    const [captchaAnswer, setCaptchaAnswer] = useState<CaptchaAnswer | null>(null);
    const [captchaOpen, setCaptchaOpen] = useState(false);
    const [sessionConflictOpen, setSessionConflictOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<FormErrors>({});
    const [serverError, setServerError] = useState('');
    const checkedAuthentication = useRef(false);
    const captchaLogin = useRef<LoginCredentials | null>(null);
    const pendingLogin = useRef<PendingLogin | null>(null);

    useEffect(() => {
        if (checkedAuthentication.current) {
            return;
        }
        checkedAuthentication.current = true;

        const notice = resolveAuthNotice();
        if (notice) {
            setServerError(AUTH_NOTICE_MESSAGES[notice]);
            // 会话已被服务端判定失效，即使本地残留 token 也停留在登录页
            return;
        }

        if (isAuthenticated()) {
            navigate(consumeReturnTo('/'), { replace: true });
        }
    }, [navigate]);

    const openCaptcha = useCallback(() => {
        if (loading) {
            return;
        }
        setCaptchaAnswer(null);
        setCaptchaOpen(true);
    }, [loading]);

    const closeCaptcha = useCallback(() => {
        captchaLogin.current = null;
        setCaptchaOpen(false);
    }, []);

    function handleCaptchaVerified(answer: CaptchaAnswer) {
        const credentials = captchaLogin.current;
        closeCaptcha();
        if (credentials) {
            void performLogin(answer, false, credentials);
            return;
        }
        setCaptchaAnswer(answer);
    }

    function validate(): FormErrors {
        const errs: FormErrors = {};
        if (!loginName.trim()) {
            errs.loginName = '请输入用户名';
        }
        if (!password) {
            errs.password = '请输入密码';
        }
        return errs;
    }

    function handleLoginFailure(
        error: unknown,
        answer: CaptchaAnswer,
        forcedReplacement: boolean,
        credentials: LoginCredentials,
    ) {
        if (error instanceof PasswordChangeRequiredError) {
            setSetup({ username: credentials.username, password: credentials.password, captcha: answer });
            return;
        }
        if (error instanceof SessionConflictError) {
            if (forcedReplacement) {
                showRequestError(error);
                return;
            }
            pendingLogin.current = { ...credentials, captcha: answer };
            setServerError('');
            setSessionConflictOpen(true);
            return;
        }

        showRequestError(error instanceof Error ? error : new Error('登录失败，请重试'));
    }

    async function performLogin(
        answer: CaptchaAnswer,
        forcedReplacement: boolean,
        credentials: LoginCredentials,
    ) {
        setCaptchaAnswer(null);
        setLoading(true);
        try {
            await login({
                ...credentials,
                captchaId: answer.id,
                captchaX: answer.x,
                forcedReplacement,
            });
        } catch (error: unknown) {
            handleLoginFailure(error, answer, forcedReplacement, credentials);
            setLoading(false);
            return;
        }

        try {
            await beginAuthorization();
        } catch (error: unknown) {
            showRequestError(error instanceof Error ? error : new Error('无法发起认证'));
            setLoading(false);
        }
    }

    function handleSessionConflictConfirm() {
        const pending = pendingLogin.current;
        pendingLogin.current = null;
        setSessionConflictOpen(false);
        if (!pending) {
            return;
        }
        void performLogin(pending.captcha, true, {
            username: pending.username,
            password: pending.password,
            newPassword: pending.newPassword,
        });
    }

    function handleSessionConflictCancel() {
        pendingLogin.current = null;
        setSessionConflictOpen(false);
        setServerError('已取消强制登录');
    }

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        if (loading || captchaOpen || sessionConflictOpen) {
            return;
        }
        setServerError('');

        const errs = validate();
        if (Object.keys(errs).length > 0) {
            setErrors(errs);
            return;
        }
        setErrors({});
        const credentials = { username: loginName.trim(), password };
        if (!captchaAnswer) {
            captchaLogin.current = credentials;
            openCaptcha();
            return;
        }
        await performLogin(captchaAnswer, false, credentials);
    }

    const inputClass = (field: keyof FormErrors) =>
        `w-full rounded-md border bg-white px-4 py-3 text-sm outline-none transition-all duration-200 ${
            errors[field]
                ? 'border-red-300 bg-red-50/30 focus:border-red-400 focus:ring-4 focus:ring-red-50'
                : 'border-gray-200 focus:border-primary-400 focus:ring-4 focus:ring-primary-50 hover:border-gray-300'
        }`;

    return (
        <div className="flex h-screen overflow-hidden">
            {/* Left — Brand panel */}
            <div className="relative hidden w-[42%] lg:flex flex-col justify-between overflow-hidden select-none bg-primary-950">
                <img
                    src={loginBg}
                    alt=""
                    fetchPriority="high"
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-primary-900/85 via-primary-800/70 to-slate-900/80" />

                {/* Top logo */}
                <div className="relative mx-14 mt-14">
                    <OrbitWordmark className="h-14 w-auto" />
                </div>

                {/* Center brand text */}
                <div className="relative mb-20 px-14">
                    <h1 className="text-[2.65rem] font-bold leading-tight tracking-tight text-white">
                        连接万物
                        <br />
                        智驭未来
                    </h1>
                    <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-primary-100/90">
                        一站式智慧互联运营管理系统，以数据为纽带、以智能为引擎，助力企业构建全域数字化运营体系，实现业务协同与高效决策。
                    </p>

                    {/* Decorative dots */}
                    <div className="mt-10 flex gap-3">
                        <div className="h-1.5 w-8 rounded-full bg-white/60" />
                        <div className="h-1.5 w-1.5 rounded-full bg-white/30" />
                        <div className="h-1.5 w-1.5 rounded-full bg-white/30" />
                    </div>
                </div>

                {/* Bottom subtle gradient bar */}
                <div className="relative h-1 w-full bg-gradient-to-r from-primary-400/40 via-white/20 to-transparent" />
            </div>

            {/* Right — Form panel */}
            <div className="flex w-full items-center justify-center bg-gradient-to-br from-slate-50 via-white to-primary-50/30 px-6 lg:w-[58%]">
                {/* Background decorative blobs */}
                <div className="pointer-events-none absolute right-[20%] top-[10%] h-64 w-64 rounded-full bg-primary-100/40 blur-3xl" />
                <div className="pointer-events-none absolute right-[40%] bottom-[15%] h-48 w-48 rounded-full bg-amber-50/60 blur-3xl" />

                <div className="relative w-full max-w-140">
                    {/* Form card */}
                    <div className="rounded-lg bg-white p-8 shadow-[0_8px_40px_rgb(0,0,0,0.07)] ring-1 ring-gray-900/5 select-none">
                        {/* Header */}
                        <div className="mb-8">
                            <div className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-1.5 text-xs font-medium text-primary-600">
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary-500" />
                                欢迎回来
                            </div>
                            <h2 className="mt-4 text-3xl font-bold tracking-tight text-gray-900">
                                账号登录
                            </h2>
                            <p className="mt-2 text-sm leading-relaxed text-gray-500">
                                请输入您的账号信息以继续访问系统
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                            {/* Username */}
                            <div>
                                <div className="mb-2 flex items-center justify-between gap-3">
                                    <label
                                        htmlFor="loginName"
                                        className="text-sm font-medium text-gray-700"
                                    >
                                        用户名
                                    </label>
                                    <span className="text-xs text-red-500" role="alert">
                                        {errors.loginName}
                                    </span>
                                </div>
                                <div className="relative">
                                    <svg
                                        className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                        />
                                    </svg>
                                    <input
                                        id="loginName"
                                        type="text"
                                        value={loginName}
                                        onChange={(e) => setLoginName(e.target.value)}
                                        className={`${inputClass('loginName')} pl-11`}
                                        placeholder="请输入用户名"
                                        autoComplete="username"
                                    />
                                </div>
                            </div>

                            {/* Password */}
                            <div>
                                <div className="mb-2 flex items-center justify-between gap-3">
                                    <label
                                        htmlFor="password"
                                        className="text-sm font-medium text-gray-700"
                                    >
                                        密码
                                    </label>
                                    <span className="text-xs text-red-500" role="alert">
                                        {errors.password}
                                    </span>
                                </div>
                                <div className="relative">
                                    <svg
                                        className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                        />
                                    </svg>
                                    <input
                                        id="password"
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className={`${inputClass('password')} pl-11`}
                                        placeholder="请输入密码"
                                        autoComplete="current-password"
                                    />
                                </div>
                            </div>

                            {/* Captcha */}
                            <div>
                                <span className="mb-2 block text-sm font-medium text-gray-700">
                                    安全验证
                                </span>
                                <button
                                    type="button"
                                    onClick={openCaptcha}
                                    disabled={loading || captchaOpen || sessionConflictOpen}
                                    className={`flex w-full items-center justify-between rounded-md border px-4 py-3 text-sm transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                                        captchaAnswer
                                            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-700'
                                            : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        {captchaAnswer ? (
                                            <svg
                                                className="h-4 w-4"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                                />
                                            </svg>
                                        ) : (
                                            <svg
                                                className="h-4 w-4"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                                />
                                            </svg>
                                        )}
                                        {captchaAnswer ? '验证完成' : '点击完成滑块验证'}
                                    </span>
                                    <span
                                        className={`text-xs font-medium ${
                                            captchaAnswer ? 'text-emerald-600' : 'text-primary-600'
                                        }`}
                                    >
                                        {captchaAnswer ? '重新验证' : '去验证'}
                                    </span>
                                </button>
                            </div>

                            {/* Submit */}
                            <button
                                type="submit"
                                disabled={loading || captchaOpen || sessionConflictOpen}
                                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-md bg-gradient-to-r from-primary-500 to-primary-400 px-5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(51,154,240,0.3)] transition-all duration-200 hover:shadow-[0_6px_20px_rgba(51,154,240,0.4)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:shadow-[0_4px_14px_rgba(51,154,240,0.3)]"
                            >
                                {loading ? (
                                    <span className="inline-flex items-center gap-2">
                                        <svg
                                            className="h-4 w-4 animate-spin"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                        >
                                            <circle
                                                className="opacity-25"
                                                cx="12"
                                                cy="12"
                                                r="10"
                                                stroke="currentColor"
                                                strokeWidth="4"
                                            />
                                            <path
                                                className="opacity-75"
                                                fill="currentColor"
                                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                            />
                                        </svg>
                                        登录中...
                                    </span>
                                ) : (
                                    '登 录'
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
            {/* 服务端错误使用浮层展示，不参与布局，避免登录卡片高度跳动 */}
            {serverError && (
                <div
                    role="alert"
                    className="fixed left-1/2 top-6 z-50 flex w-[calc(100%-3rem)] max-w-lg -translate-x-1/2 items-start gap-3 rounded-lg border border-red-100 bg-red-50 px-5 py-3.5 text-sm text-red-700 shadow-lg"
                >
                    <svg
                        className="h-5 w-5 shrink-0 text-red-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 9v2m0 4h.01M12 3l9.66 16.5H2.34L12 3z"
                        />
                    </svg>
                    <span>{serverError}</span>
                </div>
            )}
            {setup && <PasswordSetup account={setup.username} current={setup.password} busy={loading}
                onClose={() => { setSetup(undefined); setPassword(''); }}
                onSave={(newPassword) => {
                    setSetup(undefined);
                    void performLogin(setup.captcha, false, {
                        username: setup.username, password: setup.password, newPassword,
                    });
                }} />}
            <CaptchaModal
                open={captchaOpen}
                onClose={closeCaptcha}
                onVerified={handleCaptchaVerified}
            />
            <ConfirmDialog
                open={sessionConflictOpen}
                title="登录提示"
                message="该账号已在其他地方登录，是否强制登录？"
                confirmText="强制登录"
                cancelText="取消"
                onConfirm={handleSessionConflictConfirm}
                onCancel={handleSessionConflictCancel}
            />
        </div>
    );
}
