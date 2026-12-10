import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Input, Switch } from 'antd';
import { Field, StatusBadge } from '@/components/form-field';
import { getErrorMessage } from '@/services/request';
import { userApi } from '@/services/user';
import { useMenuStore } from '@/stores/menu';
import { encryptPassword } from '@/utils/crypto';
import type { AuthenticatedUser } from '@/types/user';

const TABS = [
    { key: 'profile', label: '个人信息' },
    { key: 'preferences', label: '个人配置' },
    { key: 'password', label: '修改密码' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const SIDEBAR_COLLAPSED_KEY = 'orbit.layout.sidebarCollapsed';

function InfoItem({ label, value }: { label: string; value?: string | null }) {
    return (
        <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
            <p className="mt-1 text-sm text-slate-800">{value || '—'}</p>
        </div>
    );
}

function readCollapsedPreference(): boolean {
    try {
        return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
        return false;
    }
}

export default function Account() {
    const [searchParams, setSearchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');
    const activeTab: TabKey = TABS.some((tab) => tab.key === tabParam)
        ? (tabParam as TabKey)
        : 'profile';

    const scope = useMenuStore((state) => state.scope);
    const [user, setUser] = useState<AuthenticatedUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [collapsedPreference, setCollapsedPreference] = useState(readCollapsedPreference);

    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordSaving, setPasswordSaving] = useState(false);
    const [passwordError, setPasswordError] = useState('');
    const [passwordMessage, setPasswordMessage] = useState('');

    useEffect(() => {
        let cancelled = false;
        userApi
            .current()
            .then((result) => {
                if (!cancelled) {
                    setUser(result);
                }
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setError(getErrorMessage(err));
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, []);

    function switchTab(tab: TabKey) {
        setSearchParams({ tab }, { replace: true });
    }

    function handleCollapsedPreference(checked: boolean) {
        setCollapsedPreference(checked);
        try {
            localStorage.setItem(SIDEBAR_COLLAPSED_KEY, checked ? '1' : '0');
        } catch {
            // localStorage 不可用时仅保留当前会话状态
        }
    }

    async function handleChangePassword(event: FormEvent) {
        event.preventDefault();
        setPasswordError('');
        setPasswordMessage('');
        if (!oldPassword || !newPassword || !confirmPassword) {
            setPasswordError('请填写完整的密码信息');
            return;
        }
        if (newPassword.length < 8) {
            setPasswordError('新密码长度不能少于8位');
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError('两次输入的新密码不一致');
            return;
        }
        setPasswordSaving(true);
        try {
            await userApi.updatePassword({
                oldPassword: encryptPassword(oldPassword),
                newPassword: encryptPassword(newPassword),
            });
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setPasswordMessage('密码修改成功，当前登录状态保持有效');
        } catch (err) {
            setPasswordError(getErrorMessage(err));
        } finally {
            setPasswordSaving(false);
        }
    }

    const initials = (user?.name || user?.username || 'U').slice(0, 1).toUpperCase();

    return (
        <div className="orbit-page">
            <div className="orbit-panel">
                <div className="orbit-toolbar orbit-account-tabs">
                    {TABS.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            aria-current={activeTab === tab.key ? 'true' : undefined}
                            onClick={() => switchTab(tab.key)}
                            className={`cursor-pointer border-b-2 px-4 py-2.5 text-[13px] transition-colors ${
                                activeTab === tab.key
                                    ? 'border-primary-600 font-medium text-primary-700'
                                    : 'border-transparent text-[#666] hover:text-primary-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="p-5">
                    {error && (
                        <div className="mb-4 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                            {error}
                        </div>
                    )}

                    {activeTab === 'profile' && (
                        <div>
                            <div className="mb-6 flex items-center gap-4 border-b border-slate-100 pb-5">
                                {user?.avatar ? (
                                    <img
                                        src={user.avatar}
                                        alt=""
                                        className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                                    />
                                ) : (
                                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-lg font-semibold text-slate-500">
                                        {initials}
                                    </span>
                                )}
                                <div>
                                    <p className="text-base font-semibold text-slate-900">
                                        {loading ? '加载中...' : user?.name || '未获取到用户信息'}
                                    </p>
                                    <p className="mt-0.5 text-sm text-slate-500">
                                        {user?.username || '—'}
                                    </p>
                                </div>
                            </div>
                            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                                <InfoItem
                                    label="所属租户"
                                    value={scope?.scope === 'ADMIN' ? '平台级' : user?.tenantId}
                                />
                                <InfoItem label="联系电话" value={user?.phone} />
                                <InfoItem label="电子邮箱" value={user?.email} />
                                <div>
                                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                        账号状态
                                    </p>
                                    <div className="mt-1">
                                        {user?.status == null ? (
                                            '—'
                                        ) : (
                                            <StatusBadge status={user.status} />
                                        )}
                                    </div>
                                </div>
                            </div>
                            <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-400">
                                个人信息由系统管理员维护，如需变更请联系管理员。
                            </p>
                        </div>
                    )}

                    {activeTab === 'preferences' && (
                        <div className="space-y-6">
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">界面偏好</h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    偏好保存在当前浏览器中。
                                </p>
                            </div>
                            <div className="flex items-start justify-between gap-4 rounded-sm border border-slate-200 p-4">
                                <div>
                                    <p className="text-sm font-medium text-slate-800">
                                        默认收起侧边栏
                                    </p>
                                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                        开启后再次进入系统时侧边栏默认折叠，可在侧边栏顶部随时展开。
                                    </p>
                                </div>
                                <Switch
                                    checked={collapsedPreference}
                                    onChange={handleCollapsedPreference}
                                />
                            </div>
                        </div>
                    )}

                    {activeTab === 'password' && (
                        <form
                            className="max-w-md space-y-4"
                            onSubmit={(event) => void handleChangePassword(event)}
                        >
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900">
                                    修改登录密码
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    新密码长度不少于8位，修改后当前登录状态保持有效。
                                </p>
                            </div>
                            <Field label="原密码" required>
                                <Input.Password
                                    value={oldPassword}
                                    onChange={(event) => setOldPassword(event.target.value)}
                                    autoComplete="current-password"
                                />
                            </Field>
                            <Field label="新密码" required>
                                <Input.Password
                                    value={newPassword}
                                    onChange={(event) => setNewPassword(event.target.value)}
                                    autoComplete="new-password"
                                />
                            </Field>
                            <Field label="确认新密码" required>
                                <Input.Password
                                    value={confirmPassword}
                                    onChange={(event) => setConfirmPassword(event.target.value)}
                                    autoComplete="new-password"
                                />
                            </Field>
                            {passwordError && (
                                <p className="text-sm text-red-500">{passwordError}</p>
                            )}
                            {passwordMessage && (
                                <p className="text-sm text-emerald-600">{passwordMessage}</p>
                            )}
                            <Button type="primary" htmlType="submit" loading={passwordSaving}>
                                {passwordSaving ? '保存中...' : '保存新密码'}
                            </Button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
