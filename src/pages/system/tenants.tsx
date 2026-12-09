import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button, Checkbox, DatePicker, Input, InputNumber, Pagination, Select } from 'antd';
import dayjs from 'dayjs';
import Modal from '@/components/modal';
import {
    Field,
    StatusBadge,
    buttonLinkClassName,
    buttonPrimaryClassName,
    buttonSecondaryClassName,
} from '@/components/form-field';
import { moduleApi } from '@/services/module';
import { getErrorMessage } from '@/services/request';
import { tenantApi } from '@/services/tenant';
import type { PageResult } from '@/types/common';
import type { ModuleOption } from '@/types/menu';
import type { CreatedTenant, Tenant, TenantPayload, TenantQuery } from '@/types/tenant';
import { formatDateTime } from '@/utils/format';

interface TenantFormState {
    code: string;
    name: string;
    status: number;
    deploymentMode: string;
    edition: string;
    expiredAtLocal: string;
    maxUsers: string;
    maxOnlineUsers: string;
    contactName: string;
    contactPhone: string;
    contactEmail: string;
    address: string;
    description: string;
}

const EMPTY_FORM: TenantFormState = {
    code: '',
    name: '',
    status: 1,
    deploymentMode: 'SAAS',
    edition: '',
    expiredAtLocal: '',
    maxUsers: '',
    maxOnlineUsers: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    address: '',
    description: '',
};

const EMPTY_PAGE: PageResult<Tenant> = {
    pageNumber: 1,
    pageSize: 10,
    total: 0,
    elements: [],
};

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

function toLocalInput(iso: string | null): string {
    if (!iso) {
        return '';
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
        date.getHours(),
    )}:${pad(date.getMinutes())}`;
}

function fromLocalInput(value: string): string | null {
    if (!value) {
        return null;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export default function Tenants() {
    const [page, setPage] = useState<PageResult<Tenant>>(EMPTY_PAGE);
    const [query, setQuery] = useState<TenantQuery>({ pageNumber: 1, pageSize: 10 });
    const [keywordInput, setKeywordInput] = useState('');
    const [statusInput, setStatusInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<TenantFormState>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');
    const [administrator, setAdministrator] = useState<Pick<
        CreatedTenant, 'administratorUsername' | 'administratorInitialPassword'
    > | null>(null);

    const [modulesOpen, setModulesOpen] = useState(false);
    const [moduleTenant, setModuleTenant] = useState<Tenant | null>(null);
    const [moduleOptions, setModuleOptions] = useState<ModuleOption[]>([]);
    const [selectedModules, setSelectedModules] = useState<Set<string>>(new Set());
    const [modulesLoading, setModulesLoading] = useState(false);
    const [modulesSaving, setModulesSaving] = useState(false);
    const [modulesError, setModulesError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setPage(await tenantApi.pagination(query));
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void load();
    }, [load]);

    function applyQuery(event: FormEvent) {
        event.preventDefault();
        setQuery((current) => ({
            ...current,
            keywords: keywordInput.trim() || undefined,
            status: statusInput === '' ? undefined : Number(statusInput),
            pageNumber: 1,
        }));
    }

    function openCreate() {
        setEditingId(null);
        setForm({ ...EMPTY_FORM });
        setFormError('');
        setFormOpen(true);
    }

    function openEdit(tenant: Tenant) {
        setEditingId(tenant.id);
        setForm({
            code: tenant.code,
            name: tenant.name,
            status: tenant.status,
            deploymentMode: tenant.deploymentMode || 'SAAS',
            edition: tenant.edition || '',
            expiredAtLocal: toLocalInput(tenant.expiredAt),
            maxUsers: tenant.maxUsers === null ? '' : String(tenant.maxUsers),
            maxOnlineUsers: tenant.maxOnlineUsers === null ? '' : String(tenant.maxOnlineUsers),
            contactName: tenant.contactName || '',
            contactPhone: tenant.contactPhone || '',
            contactEmail: tenant.contactEmail || '',
            address: tenant.address || '',
            description: tenant.description || '',
        });
        setFormError('');
        setFormOpen(true);
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (saving) return;
        if (!form.code.trim() || !form.name.trim()) {
            setFormError('租户编码和租户名称不能为空');
            return;
        }
        if (!form.contactName.trim() || !form.contactPhone.trim() || !form.contactEmail.trim()) {
            setFormError('联系人、联系电话和联系邮箱均为必填');
            return;
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: TenantPayload = {
                id: editingId || undefined,
                code: form.code.trim(),
                name: form.name.trim(),
                status: form.status,
                deploymentMode: form.deploymentMode || undefined,
                edition: form.edition.trim() || undefined,
                expiredAt: fromLocalInput(form.expiredAtLocal),
                maxUsers: form.maxUsers === '' ? null : Number(form.maxUsers),
                maxOnlineUsers: form.maxOnlineUsers === '' ? null : Number(form.maxOnlineUsers),
                contactName: form.contactName.trim(),
                contactPhone: form.contactPhone.trim(),
                contactEmail: form.contactEmail.trim(),
                address: form.address.trim() || undefined,
                description: form.description.trim() || undefined,
            };
            if (editingId) {
                await tenantApi.update(payload);
            } else {
                const created = await tenantApi.create(payload);
                setAdministrator({
                    administratorUsername: created.administratorUsername,
                    administratorInitialPassword: created.administratorInitialPassword,
                });
            }
            setFormOpen(false);
            await load();
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function handleToggleStatus(tenant: Tenant) {
        const action = tenant.status === 1 ? '禁用' : '启用';
        if (!window.confirm(`确认${action}租户「${tenant.name}」？`)) {
            return;
        }
        try {
            await tenantApi.updateStatus(tenant.id, tenant.status === 1 ? 0 : 1);
            await load();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    async function openModules(tenant: Tenant) {
        setModuleTenant(tenant);
        setModulesOpen(true);
        setModulesError('');
        setModulesLoading(true);
        setSelectedModules(new Set());
        try {
            const [options, enabled] = await Promise.all([
                moduleApi.options(),
                tenantApi.modules(tenant.id),
            ]);
            setModuleOptions(options);
            setSelectedModules(new Set(enabled));
        } catch (err) {
            setModulesError(getErrorMessage(err));
        } finally {
            setModulesLoading(false);
        }
    }

    function toggleModule(code: string) {
        setSelectedModules((current) => {
            const next = new Set(current);
            if (next.has(code)) {
                next.delete(code);
            } else {
                next.add(code);
            }
            return next;
        });
    }

    async function saveModules() {
        if (!moduleTenant) {
            return;
        }
        setModulesSaving(true);
        setModulesError('');
        try {
            await tenantApi.updateModules(moduleTenant.id, Array.from(selectedModules));
            setModulesOpen(false);
        } catch (err) {
            setModulesError(getErrorMessage(err));
        } finally {
            setModulesSaving(false);
        }
    }

    return (
        <div className="orbit-page">
            <div className="orbit-search">
                <form className="flex flex-wrap items-center gap-3" onSubmit={applyQuery}>
                    <Input
                        allowClear
                        style={{ width: 280 }}
                        placeholder="搜索编码 / 名称"
                        value={keywordInput}
                        onChange={(event) => setKeywordInput(event.target.value)}
                    />
                    <Select
                        style={{ width: 140 }}
                        value={statusInput}
                        onChange={(value) => setStatusInput(value)}
                        options={[
                            { value: '', label: '全部状态' },
                            { value: '1', label: '启用' },
                            { value: '0', label: '禁用' },
                        ]}
                    />
                    <Button htmlType="submit">查询</Button>
                </form>
            </div>

            {error && (
                <div className="my-2 rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-600">
                    {error}
                </div>
            )}

            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    <Button type="primary" size="small" onClick={openCreate}>
                        新建租户
                    </Button>
                    <span className="ml-auto text-xs text-[#999]">共 {page.total} 条</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">租户编码</th>
                                <th className="px-4 py-3">租户名称</th>
                                <th className="px-4 py-3">状态</th>
                                <th className="px-4 py-3">部署模式</th>
                                <th className="px-4 py-3">版本</th>
                                <th className="px-4 py-3">到期时间</th>
                                <th className="px-4 py-3">上限（用户/在线）</th>
                                <th className="px-4 py-3">联系人</th>
                                <th className="px-4 py-3 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            {page.elements.map((tenant) => (
                                <tr
                                    key={tenant.id}
                                    className="border-t border-gray-100 hover:bg-gray-50"
                                >
                                    <td className="px-4 py-3 font-mono text-xs text-gray-700">
                                        {tenant.code}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-gray-900">
                                        {tenant.name}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={tenant.status} />
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {tenant.deploymentMode || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {tenant.edition || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {formatDateTime(tenant.expiredAt)}
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {tenant.maxUsers ?? '不限'} /{' '}
                                        {tenant.maxOnlineUsers ?? '不限'}
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {tenant.contactName || '—'}
                                        {tenant.contactPhone ? `（${tenant.contactPhone}）` : ''}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right">
                                        <button
                                            type="button"
                                            className={buttonLinkClassName}
                                            onClick={() => openEdit(tenant)}
                                        >
                                            编辑
                                        </button>
                                        <button
                                            type="button"
                                            className={`${buttonLinkClassName} ml-3`}
                                            onClick={() => void openModules(tenant)}
                                        >
                                            模块
                                        </button>
                                        <button
                                            type="button"
                                            className={`${buttonLinkClassName} ml-3`}
                                            onClick={() => void handleToggleStatus(tenant)}
                                        >
                                            {tenant.status === 1 ? '禁用' : '启用'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {!loading && page.elements.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={9}
                                        className="px-4 py-10 text-center text-gray-400"
                                    >
                                        暂无租户
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                {loading && (
                    <div className="px-4 py-6 text-center text-sm text-gray-400">加载中...</div>
                )}
            </div>

            <div className="mt-3 flex justify-end">
                <Pagination
                    current={page.pageNumber}
                    pageSize={page.pageSize}
                    total={page.total}
                    showSizeChanger
                    showQuickJumper
                    pageSizeOptions={[10, 20, 50, 100]}
                    showTotal={(total) => `共 ${total} 条`}
                    onChange={(nextPage, nextPageSize) =>
                        setQuery((current) => ({
                            ...current,
                            pageNumber: nextPageSize !== current.pageSize ? 1 : nextPage,
                            pageSize: nextPageSize,
                        }))
                    }
                />
            </div>

            <Modal
                open={formOpen}
                title={editingId ? '编辑租户' : '新建租户'}
                width="xl"
                onClose={() => setFormOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className={buttonSecondaryClassName}
                            onClick={() => setFormOpen(false)}
                        >
                            取消
                        </button>
                        <button
                            type="submit"
                            form="tenant-form"
                            className={buttonPrimaryClassName}
                            disabled={saving}
                        >
                            {saving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <form
                    id="tenant-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="租户编码" required>
                            <Input
                                value={form.code}
                                onChange={(event) => setForm({ ...form, code: event.target.value })}
                            />
                        </Field>
                        <Field label="租户名称" required>
                            <Input
                                value={form.name}
                                onChange={(event) => setForm({ ...form, name: event.target.value })}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <Field label="状态">
                            <Select
                                style={{ width: '100%' }}
                                value={form.status}
                                onChange={(value) => setForm({ ...form, status: value })}
                                options={[
                                    { value: 1, label: '启用' },
                                    { value: 0, label: '禁用' },
                                ]}
                            />
                        </Field>
                        <Field label="部署模式">
                            <Select
                                style={{ width: '100%' }}
                                value={form.deploymentMode}
                                onChange={(value) => setForm({ ...form, deploymentMode: value })}
                                options={[
                                    { value: 'SAAS', label: 'SAAS' },
                                    { value: 'PRIVATE', label: 'PRIVATE' },
                                ]}
                            />
                        </Field>
                        <Field label="版本">
                            <Input
                                value={form.edition}
                                onChange={(event) =>
                                    setForm({ ...form, edition: event.target.value })
                                }
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <Field label="授权到期时间">
                            <DatePicker
                                showTime
                                style={{ width: '100%' }}
                                value={form.expiredAtLocal ? dayjs(form.expiredAtLocal) : null}
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        expiredAtLocal: value
                                            ? value.format('YYYY-MM-DDTHH:mm')
                                            : '',
                                    })
                                }
                            />
                        </Field>
                        <Field label="用户数上限" hint="留空表示不限">
                            <InputNumber
                                style={{ width: '100%' }}
                                min={0}
                                value={form.maxUsers === '' ? null : Number(form.maxUsers)}
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        maxUsers: value === null ? '' : String(value),
                                    })
                                }
                            />
                        </Field>
                        <Field label="在线数上限" hint="留空表示不限">
                            <InputNumber
                                style={{ width: '100%' }}
                                min={0}
                                value={
                                    form.maxOnlineUsers === '' ? null : Number(form.maxOnlineUsers)
                                }
                                onChange={(value) =>
                                    setForm({
                                        ...form,
                                        maxOnlineUsers: value === null ? '' : String(value),
                                    })
                                }
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <Field label="联系人" required>
                            <Input
                                required
                                maxLength={64}
                                value={form.contactName}
                                onChange={(event) =>
                                    setForm({ ...form, contactName: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="联系电话" required>
                            <Input
                                required
                                maxLength={32}
                                type="tel"
                                value={form.contactPhone}
                                onChange={(event) =>
                                    setForm({ ...form, contactPhone: event.target.value })
                                }
                            />
                        </Field>
                        <Field label="联系邮箱" required>
                            <Input
                                required
                                maxLength={128}
                                type="email"
                                value={form.contactEmail}
                                onChange={(event) =>
                                    setForm({ ...form, contactEmail: event.target.value })
                                }
                            />
                        </Field>
                    </div>
                    <Field label="地址">
                        <Input
                            value={form.address}
                            onChange={(event) => setForm({ ...form, address: event.target.value })}
                        />
                    </Field>
                    <Field label="备注">
                        <Input.TextArea
                            rows={3}
                            value={form.description}
                            onChange={(event) =>
                                setForm({ ...form, description: event.target.value })
                            }
                        />
                    </Field>
                    {formError && <p className="text-sm text-red-500">{formError}</p>}
                </form>
            </Modal>

            {administrator && (
                <Modal
                    open
                    title="租户管理员已创建"
                    description="初始密码仅展示一次，请安全转交给联系人，并提醒其登录后修改密码。"
                    onClose={() => setAdministrator(null)}
                    footer={<Button type="primary" onClick={() => setAdministrator(null)}>完成</Button>}
                >
                    <div className="space-y-4">
                        <Field label="登录账号">
                            <Input readOnly value={administrator.administratorUsername} />
                        </Field>
                        <Field label="初始密码">
                            <Input readOnly value={administrator.administratorInitialPassword} />
                        </Field>
                    </div>
                </Modal>
            )}

            <Modal
                open={modulesOpen}
                title={`设置租户模块${moduleTenant ? ` · ${moduleTenant.name}` : ''}`}
                description="勾选该租户已开通的功能模块，租户管理员只能为已开通模块配置正常菜单。"
                onClose={() => setModulesOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className={buttonSecondaryClassName}
                            onClick={() => setModulesOpen(false)}
                        >
                            取消
                        </button>
                        <button
                            type="button"
                            className={buttonPrimaryClassName}
                            disabled={modulesSaving || modulesLoading}
                            onClick={() => void saveModules()}
                        >
                            {modulesSaving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                {modulesLoading ? (
                    <p className="text-sm text-gray-400">加载中...</p>
                ) : (
                    <div className="space-y-2">
                        {moduleOptions.length === 0 && (
                            <p className="text-sm text-gray-400">
                                暂无可选功能模块，请先创建功能模块。
                            </p>
                        )}
                        {moduleOptions.map((option) => (
                            <label
                                key={option.code}
                                className="flex cursor-pointer items-center gap-3 rounded-md border border-gray-200 px-3 py-2 text-sm hover:bg-gray-50"
                            >
                                <Checkbox
                                    checked={option.systemBasic === 1 || selectedModules.has(option.code)}
                                    disabled={option.systemBasic === 1}
                                    onChange={() => toggleModule(option.code)}
                                />
                                <span className="font-medium text-gray-800">{option.name}</span>
                                {option.systemBasic === 1 && (
                                    <span className="text-xs text-gray-500">默认开通</span>
                                )}
                                <span className="font-mono text-xs text-gray-400">
                                    {option.code}
                                </span>
                            </label>
                        ))}
                    </div>
                )}
                {modulesError && <p className="mt-3 text-sm text-red-500">{modulesError}</p>}
            </Modal>
        </div>
    );
}
