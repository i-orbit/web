import { useConfirmDialog } from '@/components/confirm-dialog';
import { isSharedTenantAdministrator } from '@/types/role';
import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button, Checkbox, Input, InputNumber, Select } from 'antd';
import MenuIcon from '@/components/menu-icon';
import Modal from '@/components/modal';
import {
    Field,
    StatusBadge,
    buttonLinkClassName,
    buttonPrimaryClassName,
    buttonSecondaryClassName,
} from '@/components/form-field';
import { menuApi } from '@/services/menu';
import { getErrorMessage } from '@/services/request';
import { roleApi } from '@/services/role';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode, MenuPayload, MenuScope, MenuTarget, MenuType } from '@/types/menu';
import type { Role } from '@/types/role';
import RoleDataPermissionModal from './role-data-permission-modal';

interface MenuFormState {
    parentId: string;
    type: MenuType;
    code: string;
    name: string;
    path: string;
    target: MenuTarget;
    component: string;
    icon: string;
    moduleCode: string;
    visible: number;
    status: number;
    showOrder: number;
}

const EMPTY_MENU_FORM: MenuFormState = {
    parentId: '',
    type: 'NORMAL',
    code: '',
    name: '',
    path: '',
    target: '_self',
    component: '',
    icon: '',
    moduleCode: '',
    visible: 1,
    status: 1,
    showOrder: 0,
};

const MENU_TYPE_LABELS: Record<MenuType, string> = {
    ADMIN: '后台',
    NORMAL: '正常',
    CUSTOM: '自定义',
};

const MENU_TYPE_CLASS_NAMES: Record<MenuType, string> = {
    ADMIN: 'bg-amber-50 text-amber-600',
    NORMAL: 'bg-primary-50 text-primary-600',
    CUSTOM: 'bg-emerald-50 text-emerald-600',
};

function collectIds(node: MenuNode): string[] {
    return [node.id, ...node.children.flatMap(collectIds)];
}

function flattenOptions(nodes: MenuNode[], depth = 0): Array<{ id: string; label: string }> {
    return nodes.flatMap((node) => [
        { id: node.id, label: `${'— '.repeat(depth)}${node.name}` },
        ...flattenOptions(node.children, depth + 1),
    ]);
}

function isBuiltInMenu(node: MenuNode): boolean {
    return node.type === 'ADMIN' && node.code === 'ADMIN_MENU';
}

function MenuCheckboxTree({
    nodes,
    checkedIds,
    onToggle,
    depth = 0,
}: {
    nodes: MenuNode[];
    checkedIds: Set<string>;
    onToggle: (node: MenuNode) => void;
    depth?: number;
}) {
    return (
        <>
            {nodes.map((node) => (
                <div key={node.id}>
                    <label
                        className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm text-gray-700 hover:bg-gray-50"
                        style={{ paddingLeft: `${8 + depth * 18}px` }}
                    >
                        <Checkbox
                            checked={checkedIds.has(node.id)}
                            onChange={() => onToggle(node)}
                        />
                        <MenuIcon value={node.icon} className="data-[menu-icon=svg]:brightness-0" />
                        <span>{node.name}</span>
                        <span className="font-mono text-xs text-gray-400">{node.code}</span>
                    </label>
                    {node.children.length > 0 && (
                        <MenuCheckboxTree
                            nodes={node.children}
                            checkedIds={checkedIds}
                            onToggle={onToggle}
                            depth={depth + 1}
                        />
                    )}
                </div>
            ))}
        </>
    );
}

function MenuRows({
    nodes,
    depth,
    moduleNames,
    onEdit,
    onDelete,
    onToggleStatus,
}: {
    nodes: MenuNode[];
    depth: number;
    moduleNames: Map<string, string>;
    onEdit: (node: MenuNode) => void;
    onDelete: (node: MenuNode) => void;
    onToggleStatus: (node: MenuNode) => void;
}) {
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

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
                                {node.children.length > 0 ? (
                                    <button
                                        type="button"
                                        className="w-4 cursor-pointer text-xs text-gray-400"
                                        onClick={() =>
                                            setCollapsed((current) => ({
                                                ...current,
                                                [node.id]: !current[node.id],
                                            }))
                                        }
                                    >
                                        {collapsed[node.id] ? '▸' : '▾'}
                                    </button>
                                ) : (
                                    <span className="w-4" />
                                )}
                                <MenuIcon value={node.icon} className="data-[menu-icon=svg]:brightness-0" />
                                <span className="font-medium text-gray-900">{node.name}</span>
                                <span
                                    className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-normal ${
                                        MENU_TYPE_CLASS_NAMES[node.type] ??
                                        'bg-gray-100 text-gray-500'
                                    }`}
                                >
                                    {MENU_TYPE_LABELS[node.type] ?? node.type}
                                </span>
                            </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">{node.code}</td>
                        <td className="px-4 py-3 text-gray-500">
                            {node.moduleCode
                                ? moduleNames.get(node.moduleCode) || node.moduleCode
                                : '—'}
                        </td>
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
                                disabled={isBuiltInMenu(node)}
                                title={isBuiltInMenu(node) ? '内置菜单不允许删除' : undefined}
                                onClick={() => onDelete(node)}
                            >
                                删除
                            </button>
                        </td>
                    </tr>
                    {!collapsed[node.id] && node.children.length > 0 && (
                        <MenuRows
                            nodes={node.children}
                            depth={depth + 1}
                            moduleNames={moduleNames}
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

export default function MenuManagement() {
    const { confirm, dialog } = useConfirmDialog();
    const [scope, setScope] = useState<MenuScope | null>(null);
    const [scopeError, setScopeError] = useState('');
    const [tree, setTree] = useState<MenuNode[]>([]);
    const [allTree, setAllTree] = useState<MenuNode[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [keywordInput, setKeywordInput] = useState('');
    const [moduleInput, setModuleInput] = useState('');
    const [query, setQuery] = useState({ keywords: '', moduleCode: '' });

    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<MenuNode | null>(null);
    const [form, setForm] = useState<MenuFormState>(EMPTY_MENU_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const [roles, setRoles] = useState<Role[]>([]);
    const [dataPermissionsOpen, setDataPermissionsOpen] = useState(false);
    const [roleModalOpen, setRoleModalOpen] = useState(false);
    const [roleId, setRoleId] = useState('');
    const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
    const [roleLoading, setRoleLoading] = useState(false);
    const [roleSaving, setRoleSaving] = useState(false);
    const [roleError, setRoleError] = useState('');
    const [roleMessage, setRoleMessage] = useState('');

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const result = await menuApi.scope();
                if (cancelled) {
                    return;
                }
                setScope(result);
                const [rolePage, fullTree] = await Promise.all([
                    result.scope === 'NORMAL' ? roleApi.pagination() : Promise.resolve(null),
                    menuApi.tree(),
                ]);
                if (cancelled) {
                    return;
                }
                setAllTree(fullTree);
                if (rolePage) {
                    setRoles(rolePage.elements.filter((role) => !isSharedTenantAdministrator(role)));
                }
            } catch (err) {
                if (!cancelled) {
                    setScopeError(getErrorMessage(err));
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const loadTree = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setTree(
                await menuApi.tree({
                    keywords: query.keywords || undefined,
                    moduleCode: query.moduleCode || undefined,
                }),
            );
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [query]);

    useEffect(() => {
        void loadTree();
    }, [loadTree]);

    const moduleNames = useMemo(
        () => new Map((scope?.modules ?? []).map((item) => [item.code, item.name])),
        [scope],
    );

    const parentOptions = useMemo(() => {
        const excluded = editing ? new Set(collectIds(editing)) : new Set<string>();
        return flattenOptions(allTree).filter((option) => !excluded.has(option.id));
    }, [allTree, editing]);

    async function refreshAfterChange() {
        const [filtered, full] = await Promise.all([
            menuApi.tree({
                keywords: query.keywords || undefined,
                moduleCode: query.moduleCode || undefined,
            }),
            menuApi.tree(),
        ]);
        setTree(filtered);
        setAllTree(full);
        await useMenuStore.getState().load(true);
    }

    function applyQuery(event: FormEvent) {
        event.preventDefault();
        setQuery({ keywords: keywordInput.trim(), moduleCode: moduleInput });
    }

    function openCreate() {
        setEditing(null);
        const type: MenuType = scope?.scope === 'ADMIN' ? 'ADMIN' : 'NORMAL';
        setForm({
            ...EMPTY_MENU_FORM,
            type,
            target: '_self',
            moduleCode:
                scope?.scope === 'NORMAL' && scope.modules.length === 1
                    ? scope.modules[0].code
                    : '',
        });
        setFormError('');
        setFormOpen(true);
    }

    function openEdit(node: MenuNode) {
        setEditing(node);
        setForm({
            parentId: node.parentId || '',
            type: node.type,
            code: node.code,
            name: node.name,
            path: node.path || '',
            target: node.target ?? (node.type === 'CUSTOM' ? '_blank' : '_self'),
            component: node.component || '',
            icon: node.icon || '',
            moduleCode: node.moduleCode || '',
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
        if (form.type === 'CUSTOM' && !form.path.trim()) {
            setFormError('自定义菜单必须填写外部链接地址');
            return;
        }
        if (form.type === 'NORMAL' && !form.moduleCode) {
            setFormError('正常菜单必须选择功能模块');
            return;
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: MenuPayload = {
                id: editing?.id,
                parentId: form.parentId || null,
                type: form.type,
                code: form.code.trim(),
                name: form.name.trim(),
                path: form.path.trim() || undefined,
                target: form.target,
                component: form.type === 'CUSTOM' ? undefined : form.component.trim() || undefined,
                icon: form.icon.trim() || undefined,
                moduleCode: form.type === 'NORMAL' ? form.moduleCode || null : null,
                visible: form.visible,
                status: form.status,
                showOrder: form.showOrder,
            };
            if (editing) {
                await menuApi.update(payload);
            } else {
                await menuApi.create(payload);
            }
            setFormOpen(false);
            await refreshAfterChange();
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(node: MenuNode) {
        if (!(await confirm('删除菜单', `确认删除菜单「${node.name}」？存在子菜单时无法删除。`))) {
            return;
        }
        try {
            await menuApi.remove(node.id);
            await refreshAfterChange();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    async function handleToggleStatus(node: MenuNode) {
        try {
            await menuApi.updateStatus(node.id, node.status === 1 ? 0 : 1);
            await refreshAfterChange();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    function openRoleModal() {
        setRoleModalOpen(true);
        setRoleId('');
        setCheckedIds(new Set());
        setRoleError('');
        setRoleMessage('');
    }

    async function handleRoleSelect(id: string) {
        setRoleId(id);
        setRoleError('');
        setRoleMessage('');
        setCheckedIds(new Set());
        if (!id) {
            return;
        }
        setRoleLoading(true);
        try {
            setCheckedIds(new Set(await menuApi.roleMenuIds(id)));
        } catch (err) {
            setRoleError(getErrorMessage(err));
        } finally {
            setRoleLoading(false);
        }
    }

    function toggleMenuCheck(node: MenuNode) {
        setCheckedIds((current) => {
            const next = new Set(current);
            const ids = collectIds(node);
            if (current.has(node.id)) {
                ids.forEach((id) => next.delete(id));
            } else {
                ids.forEach((id) => next.add(id));
            }
            return next;
        });
    }

    async function saveRoleMenus() {
        if (!roleId) {
            setRoleError('请先选择角色');
            return;
        }
        setRoleSaving(true);
        setRoleError('');
        setRoleMessage('');
        try {
            const ids = new Set(checkedIds);
            const parentById = new Map<string, string | null>();
            const walk = (nodes: MenuNode[]) => {
                nodes.forEach((node) => {
                    parentById.set(node.id, node.parentId);
                    walk(node.children);
                });
            };
            walk(allTree);
            Array.from(ids).forEach((id) => {
                let parentId = parentById.get(id) || null;
                while (parentId) {
                    ids.add(parentId);
                    parentId = parentById.get(parentId) || null;
                }
            });
            const saved = await menuApi.updateRoleMenus(roleId, Array.from(ids));
            setCheckedIds(new Set(saved));
            setRoleMessage('保存成功');
            await useMenuStore.getState().load(true);
        } catch (err) {
            setRoleError(getErrorMessage(err));
        } finally {
            setRoleSaving(false);
        }
    }

    return (
        <div className="orbit-page">
            {dialog}
            <div className="orbit-search">
                <form className="flex flex-wrap items-center gap-3" onSubmit={applyQuery}>
                    <div className="orbit-search-field">
                        <label htmlFor="menu-keywords">关键词:</label>
                        <Input
                            id="menu-keywords"
                            allowClear
                            style={{ width: 280 }}
                            placeholder="搜索名称 / 编码 / 路由"
                            value={keywordInput}
                            onChange={(event) => setKeywordInput(event.target.value)}
                        />
                    </div>
                    {scope?.scope === 'NORMAL' && (
                        <div className="orbit-search-field">
                            <label htmlFor="menu-module">功能模块:</label>
                            <Select
                                id="menu-module"
                                style={{ width: 200 }}
                                value={moduleInput}
                                onChange={(value) => setModuleInput(value)}
                                options={[
                                    { value: '', label: '全部功能模块' },
                                    ...scope.modules.map((item) => ({
                                        value: item.code,
                                        label: item.name,
                                    })),
                                ]}
                            />
                        </div>
                    )}
                    <div className="ms-auto flex gap-2">
                        <Button className="orbit-query-button" htmlType="submit">查询</Button>
                        <Button className="orbit-reset-button" htmlType="reset" onClick={() => {
                            setKeywordInput('');
                            setModuleInput('');
                            setQuery({ keywords: '', moduleCode: '' });
                        }}>重置</Button>
                    </div>
                </form>
            </div>

            {(error || scopeError) && (
                <div className="my-2 rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-600">
                    {error || scopeError}
                </div>
            )}

            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    {scope?.scope === 'NORMAL' && (
                        <>
                            <Button size="small" onClick={openRoleModal}>
                                角色菜单授权
                            </Button>
                            <Button size="small" onClick={() => setDataPermissionsOpen(true)}>
                                角色数据授权
                            </Button>
                        </>
                    )}
                    <Button size="small" type="primary" onClick={openCreate} disabled={!scope}>
                        新建菜单
                    </Button>
                </div>
                <div className="orbit-table-scroll">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">菜单</th>
                                <th className="px-4 py-3">编码</th>
                                <th className="px-4 py-3">功能模块</th>
                                <th className="px-4 py-3">路由</th>
                                <th className="px-4 py-3">状态</th>
                                <th className="px-4 py-3">显示</th>
                                <th className="px-4 py-3">排序</th>
                                <th className="px-4 py-3 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <MenuRows
                                nodes={tree}
                                depth={0}
                                moduleNames={moduleNames}
                                onEdit={openEdit}
                                onDelete={(node) => void handleDelete(node)}
                                onToggleStatus={(node) => void handleToggleStatus(node)}
                            />
                            {!loading && tree.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-4 py-10 text-center text-gray-400">
                                        暂无菜单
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
                title={editing ? '编辑菜单' : '新建菜单'}
                description={
                    form.type === 'ADMIN'
                        ? '后台管理菜单'
                        : form.type === 'CUSTOM'
                          ? '自定义菜单'
                          : '正常菜单'
                }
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
                            form="menu-form"
                            className={buttonPrimaryClassName}
                            disabled={saving}
                        >
                            {saving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <form
                    id="menu-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="菜单编码" required>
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
                        <Field label="菜单类型" hint={editing ? '创建后不可修改' : undefined}>
                            {scope?.scope === 'NORMAL' ? (
                                <Select
                                    style={{ width: '100%' }}
                                    value={form.type}
                                    disabled={!!editing}
                                    onChange={(value) => {
                                        const type = value as MenuType;
                                        setForm((current) => ({
                                            ...current,
                                            type,
                                            target:
                                                type === 'CUSTOM' && current.target === '_self'
                                                    ? '_blank'
                                                    : current.target,
                                        }));
                                    }}
                                    options={[
                                        { value: 'NORMAL', label: '正常菜单' },
                                        ...(scope?.types?.includes('CUSTOM')
                                            ? [{ value: 'CUSTOM', label: '自定义菜单' }]
                                            : []),
                                    ]}
                                />
                            ) : (
                                <Input value="后台管理菜单" disabled />
                            )}
                        </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        {form.type === 'NORMAL' && (
                            <Field label="功能模块" required hint="租户需已开通该模块">
                                <Select
                                    style={{ width: '100%' }}
                                    value={form.moduleCode}
                                    onChange={(value) => setForm({ ...form, moduleCode: value })}
                                    options={[
                                        { value: '', label: '请选择功能模块' },
                                        ...(scope?.modules ?? []).map((item) => ({
                                            value: item.code,
                                            label: `${item.name}（${item.code}）`,
                                        })),
                                    ]}
                                />
                            </Field>
                        )}
                        {form.type === 'CUSTOM' && (
                            <Field label="外部链接地址" required hint="点击菜单后打开该地址">
                                <Input
                                    placeholder="https://example.com"
                                    value={form.path}
                                    onChange={(event) =>
                                        setForm({ ...form, path: event.target.value })
                                    }
                                />
                            </Field>
                        )}
                        <Field
                            label="打开方式"
                            hint={form.type === 'CUSTOM' ? '默认新窗口' : undefined}
                        >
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
                    {form.type !== 'CUSTOM' && (
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="前端路由">
                                <Input
                                    placeholder="/system/modules"
                                    value={form.path}
                                    onChange={(event) =>
                                        setForm({ ...form, path: event.target.value })
                                    }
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
                    )}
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

            {dataPermissionsOpen && (
                <RoleDataPermissionModal onClose={() => setDataPermissionsOpen(false)} />
            )}

            <Modal
                open={roleModalOpen}
                title="角色菜单授权"
                description="为当前租户的角色分配可见的正常/自定义菜单，勾选父级会自动包含子级。"
                width="lg"
                onClose={() => setRoleModalOpen(false)}
                footer={
                    <>
                        <button
                            type="button"
                            className={buttonSecondaryClassName}
                            onClick={() => setRoleModalOpen(false)}
                        >
                            关闭
                        </button>
                        <button
                            type="button"
                            className={buttonPrimaryClassName}
                            disabled={!roleId || roleSaving || roleLoading}
                            onClick={() => void saveRoleMenus()}
                        >
                            {roleSaving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <div className="space-y-4">
                    <Field label="角色" required>
                        <Select
                            style={{ width: '100%' }}
                            value={roleId}
                            onChange={(value) => void handleRoleSelect(value)}
                            options={[
                                { value: '', label: '请选择角色' },
                                ...roles.map((role) => ({
                                    value: role.id,
                                    label: `${role.name}（${role.code}）`,
                                })),
                            ]}
                        />
                    </Field>
                    {roleLoading && <p className="text-sm text-gray-400">加载角色菜单...</p>}
                    {roleId && !roleLoading && (
                        <div className="rounded-lg border border-gray-200 p-2">
                            {allTree.length === 0 ? (
                                <p className="px-2 py-4 text-sm text-gray-400">
                                    暂无可授权的正常菜单
                                </p>
                            ) : (
                                <MenuCheckboxTree
                                    nodes={allTree}
                                    checkedIds={checkedIds}
                                    onToggle={toggleMenuCheck}
                                />
                            )}
                        </div>
                    )}
                    {roleError && <p className="text-sm text-red-500">{roleError}</p>}
                    {roleMessage && <p className="text-sm text-emerald-600">{roleMessage}</p>}
                </div>
            </Modal>
        </div>
    );
}
