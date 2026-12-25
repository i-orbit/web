import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CaptchaAnswer } from '@/components/slider-captcha';
import Login from '@/pages/login';
import { login, PasswordChangeRequiredError } from '@/services/auth';
import { beginAuthorization } from '@/services/oauth';

vi.mock('@/components/slider-captcha', () => ({
    default: ({ onChange }: { onChange: (answer: CaptchaAnswer) => void }) => (
        <button type="button" onClick={() => onChange({ id: 'challenge', x: 42 })}>
            完成滑块
        </button>
    ),
}));

vi.mock('@/services/auth', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/services/auth')>()),
    login: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/services/oauth', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/services/oauth')>()),
    isAuthenticated: () => false,
    beginAuthorization: vi.fn().mockResolvedValue(undefined),
}));

function renderLogin() {
    render(
        <MemoryRouter>
            <Login />
        </MemoryRouter>,
    );
    fireEvent.change(screen.getByPlaceholderText('请输入用户名'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByPlaceholderText('请输入密码'), { target: { value: 'password' } });
}

describe('登录滑块验证', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('requires a new password before starting authorization', async () => {
        vi.mocked(login).mockRejectedValueOnce(new PasswordChangeRequiredError());
        renderLogin();
        fireEvent.click(screen.getByRole('button', { name: '登 录' }));
        fireEvent.click(screen.getByRole('button', { name: '完成滑块' }));
        fireEvent.change(await screen.findByPlaceholderText('至少 8 位，最多 72 字节'), { target: { value: 'changed123' } });
        fireEvent.change(screen.getByPlaceholderText('请再次输入密码'), { target: { value: 'changed123' } });
        expect(beginAuthorization).not.toHaveBeenCalled();
        fireEvent.click(screen.getByText('保存并登录'));
        await waitFor(() => expect(beginAuthorization).toHaveBeenCalledOnce());
        expect(login).toHaveBeenLastCalledWith(expect.objectContaining({ password: 'password', newPassword: 'changed123' }));
    });

    it('点击登录后，完成滑块即提交登录', async () => {
        renderLogin();
        fireEvent.click(screen.getByRole('button', { name: '登 录' }));
        expect(login).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: '完成滑块' }));

        expect(login).toHaveBeenCalledExactlyOnceWith({
            username: 'alice',
            password: 'password',
            captchaId: 'challenge',
            captchaX: 42,
            forcedReplacement: false,
        });
        await waitFor(() => expect(beginAuthorization).toHaveBeenCalledOnce());
    });

    it('取消登录触发的弹窗后，单独完成安全验证不会提交登录', () => {
        renderLogin();
        fireEvent.click(screen.getByRole('button', { name: '登 录' }));
        fireEvent.click(screen.getByRole('button', { name: '关闭验证码' }));
        fireEvent.click(screen.getByRole('button', { name: /点击完成滑块验证/ }));
        fireEvent.click(screen.getByRole('button', { name: '完成滑块' }));

        expect(login).not.toHaveBeenCalled();
        expect(screen.getByText('验证完成')).toBeInTheDocument();
    });
});
