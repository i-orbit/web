import { useEffect, useRef, useState } from 'react';
import { showRequestError } from '@/services/request';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    beginAuthorization,
    completeAuthorization,
    consumeReturnTo,
    getAccessToken,
    isAuthenticated,
    redirectToLogin,
    SessionReplacedError,
    setAuthNotice,
    silentAuthorization,
} from '@/services/oauth';

type Status = 'loading' | 'ready' | 'error';

/**
 * 未登录时跳转 OAuth2 授权服务器；回调带 code/state 时换取 token。
 */
export default function AuthGuard() {
    const location = useLocation();
    const navigate = useNavigate();
    const started = useRef(false);

    const [status, setStatus] = useState<Status>('loading');

    useEffect(() => {
        if (started.current) {
            return;
        }
        started.current = true;

        const params = new URLSearchParams(location.search);

        const oauthError = params.get('error');
        if (oauthError) {
            setStatus('error');
            showRequestError(new Error(params.get('error_description') || oauthError));
            return;
        }

        if (params.has('code') && params.has('state')) {
            completeAuthorization(params)
                .then(() => {
                    const returnTo = consumeReturnTo('/');
                    setStatus('ready');
                    navigate(returnTo, { replace: true });
                })
                .catch((err: unknown) => {
                    setStatus('error');
                    showRequestError(err instanceof Error ? err : new Error('认证失败，请重新登录'));
                });
            return;
        }

        if (isAuthenticated()) {
            setStatus('ready');
            return;
        }

        // 本地残留了已过期的 token：先静默续期，失败再回登录页并提示
        if (getAccessToken()) {
            silentAuthorization()
                .then(() => setStatus('ready'))
                .catch((err: unknown) => {
                    setAuthNotice(
                        err instanceof SessionReplacedError ? 'session_replaced' : 'expired',
                    );
                    redirectToLogin();
                });
            return;
        }

        void beginAuthorization(location.pathname + location.search).catch((err: unknown) => {
            setStatus('error');
            showRequestError(err instanceof Error ? err : new Error('无法发起认证'));
        });
    }, [location.pathname, location.search, navigate]);

    if (status === 'ready') {
        return <Outlet />;
    }

    return (
        <div className="flex h-screen items-center justify-center bg-slate-50">
            <div className="text-center">
                {status === 'loading' ? (
                    <p className="text-sm text-slate-500">正在跳转认证...</p>
                ) : (
                    <>
                        <button
                            type="button"
                            className="mt-4 cursor-pointer rounded-lg bg-primary-500 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600"
                            onClick={() => {
                                setStatus('loading');
                                void beginAuthorization('/').catch((err: unknown) => {
                                    setStatus('error');
                                    showRequestError(err instanceof Error ? err : new Error('无法发起认证'));
                                });
                            }}
                        >
                            重新登录
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
