import { useConfirmDialog } from '@/components/confirm-dialog';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Checkbox, Input, InputNumber, Select } from 'antd';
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
import type { Module, ModulePayload } from '@/types/module';
import { formatDateTime } from '@/utils/format';

const EMPTY_FORM: ModulePayload = {
    code: '',
    name: '',
    description: '',
    systemBasic: 0,
    status: 1,
    showOrder: 0,
};

export default function ModuleManagement() {
    const { confirm, dialog } = useConfirmDialog();
    const navigate = useNavigate();
    const [modules, setModules] = useState<Module[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [statusInput, setStatusInput] = useState('');
    const [query, setQuery] = useState({ keywords: '', status: '' });
    const [formOpen, setFormOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<ModulePayload>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setModules(await moduleApi.list());
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const filtered = useMemo(() => {
        const keyword = query.keywords.toLowerCase();
        return modules.filter((item) => {
            const matchesKeyword =
                !keyword ||
                item.code.toLowerCase().includes(keyword) ||
                item.name.toLowerCase().includes(keyword) ||
                (item.description || '').toLowerCase().includes(keyword);
            const matchesStatus = query.status === '' || item.status === Number(query.status);
            return matchesKeyword && matchesStatus;
        });
    }, [modules, query]);

    function openCreate() {
        setEditingId(null);
        setForm({ ...EMPTY_FORM });
        setFormError('');
        setFormOpen(true);
    }

    function openEdit(item: Module) {
        setEditingId(item.id);
        setForm({
            id: item.id,
            code: item.code,
            name: item.name,
            description: item.description || '',
            systemBasic: item.systemBasic,
            status: item.status,
            showOrder: item.showOrder,
        });
        setFormError('');
        setFormOpen(true);
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (!form.code.trim() || !form.name.trim()) {
            setFormError('模块编码和模块名称不能为空');
            return;
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: ModulePayload = {
                ...form,
                id: editingId || undefined,
                code: form.code.trim(),
                name: form.name.trim(),
                description: form.description?.trim() || undefined,
            };
            if (editingId) {
                await moduleApi.update(payload);
            } else {
                await moduleApi.create(payload);
            }
            setFormOpen(false);
            await load();
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(item: Module) {
        if (
            !(await confirm('删除功能模块', `确认删除功能模块「${item.name}」？已被菜单或租户使用的模块无法删除。`))
        ) {
            return;
        }
        try {
            await moduleApi.remove(item.id);
            await load();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    return (
        <div className="orbit-page">
            {dialog}
            <div className="orbit-search">
                <form className="flex flex-wrap items-center gap-3" onSubmit={(event) => {
                    event.preventDefault();
                    const value = new FormData(event.currentTarget).get('keywords');
                    setQuery({
                        keywords: typeof value === 'string' ? value.trim() : '',
                        status: statusInput,
                    });
                    void load();
                }}>
                    <div className="orbit-search-field">
                        <label htmlFor="module-keywords">关键词:</label>
                        <Input
                            id="module-keywords"
                            allowClear
                            style={{ width: 280 }}
                            placeholder="搜索编码 / 名称 / 描述"
                            name="keywords"
                        />
                    </div>
                    <div className="orbit-search-field">
                        <label htmlFor="module-status">状态:</label>
                        <Select
                            id="module-status"
                            style={{ width: 140 }}
                            value={statusInput}
                            onChange={setStatusInput}
                            options={[
                                { value: '', label: '全部状态' },
                                { value: '1', label: '启用' },
                                { value: '0', label: '禁用' },
                            ]}
                        />
                    </div>
                    <div className="ms-auto flex gap-2">
                        <Button className="orbit-query-button" htmlType="submit" loading={loading}>查询</Button>
                        <Button className="orbit-reset-button" htmlType="reset" onClick={() => {
                            setStatusInput('');
                            setQuery({ keywords: '', status: '' });
                            void load();
                        }}>重置</Button>
                    </div>
                </form>
            </div>

            {error && (
                <div className="my-2 rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-600">
                    {error}
                </div>
            )}

            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    <Button size="small" type="primary" onClick={openCreate}>
                        新建模块
                    </Button>
                    <span className="ml-auto text-xs text-[#999]">共 {filtered.length} 条</span>
                </div>
                <div className="orbit-table-scroll">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">模块编码</th>
                                <th className="px-4 py-3">模块名称</th>
                                <th className="px-4 py-3">描述</th>
                                <th className="px-4 py-3">类型</th>
                                <th className="px-4 py-3">状态</th>
                                <th className="px-4 py-3">排序</th>
                                <th className="px-4 py-3">创建时间</th>
                                <th className="px-4 py-3 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((item) => (
                                <tr key={item.id} className="border-t border-gray-100 hover:bg-gray-50">
                                    <td className="px-4 py-3 font-mono text-xs text-gray-700">
                                        {item.code}
                                    </td>
                                    <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                                    <td className="max-w-xs truncate px-4 py-3 text-gray-500">
                                        {item.description || '—'}
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {item.systemBasic === 1 ? '系统基础功能' : '普通功能'}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={item.status} />
                                    </td>
                                    <td className="px-4 py-3 text-gray-500">{item.showOrder}</td>
                                    <td className="px-4 py-3 text-gray-500">
                                        {formatDateTime(item.createdAt)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            type="button"
                                            className={buttonLinkClassName}
                                            onClick={() =>
                                                navigate(
                                                    `/system/modules/${encodeURIComponent(item.code)}/standard-menus`,
                                                )
                                            }
                                        >
                                            标准菜单
                                        </button>
                                        <button
                                            type="button"
                                            className={`${buttonLinkClassName} ml-4`}
                                            onClick={() => openEdit(item)}
                                        >
                                            编辑
                                        </button>
                                        <button
                                            type="button"
                                            className={`${buttonLinkClassName} ml-4 text-red-600 hover:text-red-500`}
                                            onClick={() => void handleDelete(item)}
                                        >
                                            删除
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {!loading && filtered.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-4 py-10 text-center text-gray-400">
                                        暂无功能模块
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

            <Modal
                open={formOpen}
                title={editingId ? '编辑功能模块' : '新建功能模块'}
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
                            form="module-form"
                            className={buttonPrimaryClassName}
                            disabled={saving}
                        >
                            {saving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <form
                    id="module-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <Field
                        label="模块编码"
                        required
                        hint="保存后作为菜单关联标识，建议使用大写字母和下划线"
                    >
                        <Input
                            value={form.code}
                            onChange={(event) => setForm({ ...form, code: event.target.value })}
                        />
                    </Field>
                    <Field label="模块名称" required>
                        <Input
                            value={form.name}
                            onChange={(event) => setForm({ ...form, name: event.target.value })}
                        />
                    </Field>
                    <Field label="模块描述">
                        <Input.TextArea
                            rows={3}
                            value={form.description || ''}
                            onChange={(event) =>
                                setForm({ ...form, description: event.target.value })
                            }
                        />
                    </Field>
                    <div className="grid grid-cols-2 gap-4">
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
                        <Field label="排序">
                            <InputNumber
                                style={{ width: '100%' }}
                                min={0}
                                value={form.showOrder}
                                onChange={(value) => setForm({ ...form, showOrder: value ?? 0 })}
                            />
                        </Field>
                    </div>
                    <Checkbox
                        checked={form.systemBasic === 1}
                        onChange={(event) => setForm({ ...form, systemBasic: event.target.checked ? 1 : 0 })}
                    >
                        系统基础功能（启用后所有租户默认开通）
                    </Checkbox>
                    {formError && <p className="text-sm text-red-500">{formError}</p>}
                </form>
            </Modal>
        </div>
    );
}
