import { useConfirmDialog } from '@/components/confirm-dialog';
import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Input, InputNumber, Select } from 'antd';
import MenuIcon from '@/components/menu-icon';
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
import { standardMenuApi } from '@/services/standard-menu';
import type { MenuTarget } from '@/types/menu';
import type { Module } from '@/types/module';
import type { StandardMenuNode, StandardMenuPayload } from '@/types/standard-menu';

interface StandardMenuFormState {
    parentId: string;
    code: string;
    name: string;
    path: string;
    target: MenuTarget;
    component: string;
    icon: string;
    visible: number;
    status: number;
    showOrder: number;
}

const EMPTY_FORM: StandardMenuFormState = {
    parentId: '',
    code: '',
    name: '',
    path: '',
    target: '_self',
    component: '',
    icon: '',
    visible: 1,
    status: 1,
    showOrder: 0,
};

function collectIds(node: StandardMenuNode): string[] {
    return [node.id, ...node.children.flatMap(collectIds)];
}

function flattenOptions(
    nodes: StandardMenuNode[],
    depth = 0,
): Array<{ id: string; label: string }> {
    return nodes.flatMap((node) => [
        { id: node.id, label: `${'— '.repeat(depth)}${node.name}` },
        ...flattenOptions(node.children, depth + 1),
    ]);
}

function StandardMenuRows({
    nodes,
    depth,
    onEdit,
    onDelete,
    onToggleStatus,
}: {
    nodes: StandardMenuNode[];
    depth: number;
    onEdit: (node: StandardMenuNode) => void;
    onDelete: (node: StandardMenuNode) => void;
    onToggleStatus: (node: StandardMenuNode) => void;
}) {
    return (
        <>
            {nodes.map((node) => (
                <Fragment key={node.id}>
                    <tr className="border-t border-gray-100 hover:bg-gray-50">
                        <td className="px-4 py-3">
                            <div
                                className="flex items-center gap-1"
                                style={{ paddingLeft: `${depth * 20}px` }}
                            >
                                <MenuIcon value={node.icon} className="data-[menu-icon=svg]:brightness-0" />
                                <span className="font-medium text-gray-900">{node.name}</span>
                            </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">{node.code}</td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-500">
                            {node.path ? (
                                <span className="inline-flex items-center gap-2">
                                    {node.path}
                                    {node.target === '_blank' && (
                                        <span className="rounded bg-primary-50 px-1.5 py-0.5 font-sans text-[11px] text-primary-600">
                                            新窗口
                                        </span>
                                    )}
                                </span>
                            ) : (
                                '—'
                            )}
                        </td>
                        <td className="px-4 py-3">
                            <StatusBadge status={node.status} />
                        </td>
                        <td className="px-4 py-3 text-gray-500">
                            {node.visible === 1 ? '显示' : '隐藏'}
                        </td>
                        <td className="px-4 py-3 text-gray-500">{node.showOrder}</td>
                        <td className="px-4 py-3 text-right">
                            <button
                                type="button"
                                className={buttonLinkClassName}
                                onClick={() => onEdit(node)}
                            >
                                编辑
                            </button>
                            <button
                                type="button"
                                className={`${buttonLinkClassName} ml-3`}
                                onClick={() => onToggleStatus(node)}
                            >
                                {node.status === 1 ? '禁用' : '启用'}
                            </button>
                            <button
                                type="button"
                                className={`${buttonLinkClassName} ml-3 text-red-600 hover:text-red-500`}
                                onClick={() => onDelete(node)}
                            >
                                删除
                            </button>
                        </td>
                    </tr>
                    {node.children.length > 0 && (
                        <StandardMenuRows
                            nodes={node.children}
                            depth={depth + 1}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onToggleStatus={onToggleStatus}
                        />
                    )}
                </Fragment>
            ))}
        </>
    );
}

export default function StandardMenuManagement() {
    const { confirm, dialog } = useConfirmDialog();
    const { moduleCode = '' } = useParams<{ moduleCode: string }>();
    const [module, setModule] = useState<Module | null>(null);
    const [tree, setTree] = useState<StandardMenuNode[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [syncLoading, setSyncLoading] = useState(false);

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<StandardMenuNode | null>(null);
    const [form, setForm] = useState<StandardMenuFormState>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [modules, menus] = await Promise.all([
                moduleApi.list(),
                standardMenuApi.tree(moduleCode),
            ]);
            setModule(modules.find((item) => item.code === moduleCode) ?? null);
            setTree(menus);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [moduleCode]);

    useEffect(() => {
        void load();
    }, [load]);

    const parentOptions = useMemo(() => {
        const excluded = editing ? new Set(collectIds(editing)) : new Set<string>();
        return flattenOptions(tree).filter((option) => !excluded.has(option.id));
    }, [tree, editing]);

    function openCreate() {
        setEditing(null);
        setForm({ ...EMPTY_FORM });
        setFormError('');
        setFormOpen(true);
    }

    function openEdit(node: StandardMenuNode) {
        setEditing(node);
        setForm({
            parentId: node.parentId || '',
            code: node.code,
            name: node.name,
            path: node.path || '',
            target: node.target ?? '_self',
            component: node.component || '',
            icon: node.icon || '',
            visible: node.visible,
            status: node.status,
            showOrder: node.showOrder,
        });
        setFormError('');
        setFormOpen(true);
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (!form.code.trim() || !form.name.trim()) {
            setFormError('菜单编码和菜单名称不能为空');
            return;
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: StandardMenuPayload = {
                id: editing?.id,
                moduleCode,
                parentId: form.parentId || null,
                code: form.code.trim(),
                name: form.name.trim(),
                path: form.path.trim() || undefined,
                target: form.target,
                component: form.component.trim() || undefined,
                icon: form.icon.trim() || undefined,
                visible: form.visible,
                status: form.status,
                showOrder: form.showOrder,
            };
            if (editing) {
                await standardMenuApi.update(payload);
            } else {
                await standardMenuApi.create(payload);
            }
            setFormOpen(false);
            await load();
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(node: StandardMenuNode) {
        if (!(await confirm('删除标准菜单', `确认删除标准菜单「${node.name}」？存在子菜单时无法删除。`))) {
            return;
        }
        try {
            await standardMenuApi.remove(node.id);
            await load();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    async function handleToggleStatus(node: StandardMenuNode) {
        try {
            await standardMenuApi.update({
                id: node.id,
                moduleCode,
                parentId: node.parentId,
                code: node.code,
                name: node.name,
                path: node.path || undefined,
                target: node.target ?? '_self',
                component: node.component || undefined,
                icon: node.icon || undefined,
                visible: node.visible,
                status: node.status === 1 ? 0 : 1,
                showOrder: node.showOrder,
            });
            await load();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    async function handleSync() {
        if (
            !(await confirm(
                '同步标准菜单',
                '将把当前标准菜单同步到所有已开通该模块的租户：补充缺失菜单，并覆盖已派生菜单的名称、路径、组件、图标、打开方式、排序、显示和状态。是否继续？',
            ))
        ) {
            return;
        }
        setSyncLoading(true);
        setError('');
        setMessage('');
        try {
            const result = await standardMenuApi.sync(moduleCode);
            setMessage(`同步完成，共影响 ${result.affected} 条租户菜单`);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSyncLoading(false);
        }
    }

    return (
        <div className="orbit-page">
            {dialog}
            {(error || message) && (
                <div
                    className={`mb-2 rounded-[3px] border px-3 py-2 text-[13px] ${
                        error
                            ? 'border-red-200 bg-red-50 text-red-600'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-600'
                    }`}
                >
                    {error || message}
                </div>
            )}

            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    <div className="flex items-center gap-2">
                        <Button size="small"

                            disabled={syncLoading || loading}
                            onClick={() => void handleSync()}
                        >
                            {syncLoading ? '同步中...' : '同步到租户'}
                        </Button>
                        <Button size="small" type="primary" onClick={openCreate}>
                            新建标准菜单
                        </Button>
                    </div>
                    <p className="ml-auto text-xs text-[#999]">
                        {module ? `${module.name}（${module.code}）` : moduleCode}
                        <span className="mx-2 text-slate-300">·</span>
                        修改模板后需手动同步到租户
                    </p>
                </div>
                <div className="orbit-table-scroll">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">菜单</th>
                                <th className="px-4 py-3">编码</th>
                                <th className="px-4 py-3">路由</th>
                                <th className="px-4 py-3">状态</th>
                                <th className="px-4 py-3">显示</th>
                                <th className="px-4 py-3">排序</th>
                                <th className="px-4 py-3 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <StandardMenuRows
                                nodes={tree}
                                depth={0}
                                onEdit={openEdit}
                                onDelete={(node) => void handleDelete(node)}
                                onToggleStatus={(node) => void handleToggleStatus(node)}
                            />
                            {!loading && tree.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                                        暂无标准菜单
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
                title={editing ? '编辑标准菜单' : '新建标准菜单'}
                description={module ? `${module.name}（${module.code}）` : moduleCode}
                width="lg"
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
                            form="standard-menu-form"
                            className={buttonPrimaryClassName}
                            disabled={saving}
                        >
                            {saving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <form
                    id="standard-menu-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="菜单编码" required hint="全局唯一">
                            <Input
                                value={form.code}
                                onChange={(event) => setForm({ ...form, code: event.target.value })}
                            />
                        </Field>
                        <Field label="菜单名称" required>
                            <Input
                                value={form.name}
                                onChange={(event) => setForm({ ...form, name: event.target.value })}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="父级菜单">
                            <Select
                                style={{ width: '100%' }}
                                value={form.parentId}
                                onChange={(value) => setForm({ ...form, parentId: value })}
                                options={[
                                    { value: '', label: '无（根菜单）' },
                                    ...parentOptions.map((option) => ({
                                        value: option.id,
                                        label: option.label,
                                    })),
                                ]}
                            />
                        </Field>
                        <Field label="打开方式">
                            <Select
                                style={{ width: '100%' }}
                                value={form.target}
                                onChange={(value) =>
                                    setForm({ ...form, target: value as MenuTarget })
                                }
                                options={[
                                    { value: '_self', label: '当前窗口' },
                                    { value: '_blank', label: '新窗口' },
                                ]}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="前端路由">
                            <Input
                                placeholder="/example/list"
                                value={form.path}
                                onChange={(event) => setForm({ ...form, path: event.target.value })}
                            />
                        </Field>
                        <Field label="前端组件">
                            <Input
                                value={form.component}
                                onChange={(event) =>
                                    setForm({ ...form, component: event.target.value })
                                }
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="图标">
                            <Input.TextArea
                                autoSize={{ minRows: 1, maxRows: 4 }}
                                placeholder="图片地址、SVG 源码或 data:image/…"
                                value={form.icon}
                                onChange={(event) => setForm({ ...form, icon: event.target.value })}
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
                        <Field label="是否显示">
                            <Select
                                style={{ width: '100%' }}
                                value={form.visible}
                                onChange={(value) => setForm({ ...form, visible: value })}
                                options={[
                                    { value: 1, label: '显示' },
                                    { value: 0, label: '隐藏' },
                                ]}
                            />
                        </Field>
                    </div>
                    {formError && <p className="text-sm text-red-500">{formError}</p>}
                </form>
            </Modal>
        </div>
    );
}
