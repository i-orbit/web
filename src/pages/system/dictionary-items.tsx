import { useConfirmDialog } from '@/components/confirm-dialog';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button, Input, InputNumber, Select } from 'antd';
import Modal from '@/components/modal';
import {
    Field,
    StatusBadge,
    buttonLinkClassName,
    buttonPrimaryClassName,
    buttonSecondaryClassName,
} from '@/components/form-field';
import { dictionaryApi } from '@/services/dictionary';
import { getErrorMessage } from '@/services/request';
import { tenantApi } from '@/services/tenant';
import type { TreeNode } from '@/types/common';
import type { DictionaryCategory, DictionaryItem, DictionaryItemPayload } from '@/types/dictionary';
import type { Tenant } from '@/types/tenant';

interface ItemFormState {
    parentId: string;
    code: string;
    name: string;
    description: string;
    displayOrder: number;
    status: number;
    tenantId: string;
}

const EMPTY_FORM: ItemFormState = {
    parentId: '',
    code: '',
    name: '',
    description: '',
    displayOrder: 0,
    status: 1,
    tenantId: '',
};

function collectItemNodeIds(node: TreeNode<DictionaryItem>): string[] {
    return [node.id, ...node.children.flatMap(collectItemNodeIds)];
}

function flattenItemOptions(
    nodes: TreeNode<DictionaryItem>[],
    depth = 0,
): Array<{ id: string; label: string }> {
    return nodes.flatMap((node) => [
        { id: node.id, label: `${'— '.repeat(depth)}${node.name}` },
        ...flattenItemOptions(node.children, depth + 1),
    ]);
}

function ItemRows({
    nodes,
    depth,
    tenantNames,
    onEdit,
    onDelete,
}: {
    nodes: TreeNode<DictionaryItem>[];
    depth: number;
    tenantNames: Map<string, string>;
    onEdit: (item: DictionaryItem) => void;
    onDelete: (item: DictionaryItem) => void;
}) {
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

    return (
        <>
            {nodes.map((node) => (
                <ItemRow
                    key={node.id}
                    node={node}
                    depth={depth}
                    tenantNames={tenantNames}
                    collapsed={collapsed[node.id] === true}
                    onToggle={() =>
                        setCollapsed((current) => ({ ...current, [node.id]: !current[node.id] }))
                    }
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            ))}
        </>
    );
}

function ItemRow({
    node,
    depth,
    tenantNames,
    collapsed,
    onToggle,
    onEdit,
    onDelete,
}: {
    node: TreeNode<DictionaryItem>;
    depth: number;
    tenantNames: Map<string, string>;
    collapsed: boolean;
    onToggle: () => void;
    onEdit: (item: DictionaryItem) => void;
    onDelete: (item: DictionaryItem) => void;
}) {
    const item = node.target;
    return (
        <>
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
                                onClick={onToggle}
                            >
                                {collapsed ? '▸' : '▾'}
                            </button>
                        ) : (
                            <span className="w-4" />
                        )}
                        <span className="font-medium text-gray-900">{node.name}</span>
                    </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-gray-600">{item.code}</td>
                <td className="max-w-xs truncate px-4 py-3 text-gray-500">
                    {item.description || '—'}
                </td>
                <td className="px-4 py-3 text-gray-500">
                    {item.tenantId ? tenantNames.get(item.tenantId) || item.tenantId : '系统通用'}
                </td>
                <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                </td>
                <td className="px-4 py-3 text-gray-500">{item.displayOrder}</td>
                <td className="px-4 py-3 text-right">
                    <button
                        type="button"
                        className={buttonLinkClassName}
                        onClick={() => onEdit(item)}
                    >
                        编辑
                    </button>
                    <button
                        type="button"
                        className={`${buttonLinkClassName} ml-4 text-red-600 hover:text-red-500`}
                        onClick={() => onDelete(item)}
                    >
                        删除
                    </button>
                </td>
            </tr>
            {!collapsed && node.children.length > 0 && (
                <ItemRows
                    nodes={node.children}
                    depth={depth + 1}
                    tenantNames={tenantNames}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            )}
        </>
    );
}

export default function DictionaryItems() {
    const { confirm, dialog } = useConfirmDialog();
    const [categories, setCategories] = useState<DictionaryCategory[]>([]);
    const [selectedCode, setSelectedCode] = useState('');
    const [category, setCategory] = useState<DictionaryCategory | null>(null);
    const [tenants, setTenants] = useState<Tenant[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<DictionaryItem | null>(null);
    const [form, setForm] = useState<ItemFormState>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const tenantNames = useMemo(
        () => new Map(tenants.map((item) => [item.id, item.name])),
        [tenants],
    );

    const loadCategory = useCallback(async (code: string) => {
        if (!code) {
            setCategory(null);
            return;
        }
        setLoading(true);
        setError('');
        try {
            setCategory(await dictionaryApi.category(code));
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const [categoryList, tenantPage] = await Promise.all([
                    dictionaryApi.categories(),
                    tenantApi.pagination({ pageNumber: 1, pageSize: 200 }),
                ]);
                if (cancelled) {
                    return;
                }
                setCategories(categoryList);
                setTenants(tenantPage.elements);
                if (categoryList.length > 0) {
                    setSelectedCode(categoryList[0].code);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(getErrorMessage(err));
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (selectedCode) {
            void loadCategory(selectedCode);
        }
    }, [selectedCode, loadCategory]);

    const items = useMemo(() => category?.items ?? [], [category]);

    const parentOptions = useMemo(() => {
        const excluded = editing
            ? new Set(
                  collectItemNodeIds(
                      findItemNode(items, editing.id) || {
                          id: editing.id,
                          name: editing.name,
                          target: editing,
                          hasAuthority: false,
                          children: [],
                      },
                  ),
              )
            : new Set<string>();
        return flattenItemOptions(items).filter((option) => !excluded.has(option.id));
    }, [items, editing]);

    function openCreate() {
        setEditing(null);
        setForm({ ...EMPTY_FORM });
        setFormError('');
        setFormOpen(true);
    }

    function openEdit(item: DictionaryItem) {
        setEditing(item);
        setForm({
            parentId: item.parentId || '',
            code: item.code,
            name: item.name,
            description: item.description || '',
            displayOrder: item.displayOrder,
            status: item.status,
            tenantId: item.tenantId || '',
        });
        setFormError('');
        setFormOpen(true);
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (!selectedCode) {
            setFormError('请先选择数据字典分类');
            return;
        }
        if (!form.code.trim() || !form.name.trim()) {
            setFormError('字典项编码和名称不能为空');
            return;
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: DictionaryItemPayload = {
                id: editing?.id,
                categoryCode: selectedCode,
                parentId: form.parentId || null,
                code: form.code.trim(),
                name: form.name.trim(),
                description: form.description.trim() || undefined,
                displayOrder: form.displayOrder,
                status: form.status,
                tenantId: form.tenantId || null,
            };
            if (editing) {
                await dictionaryApi.updateItem(payload);
            } else {
                await dictionaryApi.createItem(payload);
            }
            setFormOpen(false);
            await loadCategory(selectedCode);
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(item: DictionaryItem) {
        if (!(await confirm('删除字典项', `确认删除字典项「${item.name}」？存在子字典项时无法删除。`))) {
            return;
        }
        try {
            await dictionaryApi.removeItem(item.id);
            await loadCategory(selectedCode);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    return (
        <div className="orbit-page">
            {dialog}
            <div className="orbit-search">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="orbit-search-field">
                        <label htmlFor="dictionary-item-category">字典分类:</label>
                        <Select
                            id="dictionary-item-category"
                            style={{ width: 260 }}
                            value={selectedCode}
                            onChange={(value) => setSelectedCode(value)}
                            options={[
                                { value: '', label: '请选择字典分类' },
                                ...categories.map((item) => ({
                                    value: item.code,
                                    label: `${item.name}（${item.code}）`,
                                })),
                            ]}
                        />
                    </div>
                    <div className="ms-auto flex gap-2">
                        <Button
                            className="orbit-query-button"
                            disabled={!selectedCode}
                            loading={loading}
                            onClick={() => void loadCategory(selectedCode)}
                        >
                            查询
                        </Button>
                        <Button
                            className="orbit-reset-button"
                            disabled={categories.length === 0 || loading}
                            onClick={() => {
                                const defaultCode = categories[0].code;
                                if (selectedCode === defaultCode) {
                                    void loadCategory(defaultCode);
                                } else {
                                    setSelectedCode(defaultCode);
                                }
                            }}
                        >
                            重置
                        </Button>
                    </div>
                </div>
                {category && (
                    <p className="mt-3 text-xs text-slate-500">
                        当前分类：{category.name}（{category.code}），最大层级：
                        {category.maxAllowedLevel < 0 ? '不限制' : `${category.maxAllowedLevel} 级`}
                    </p>
                )}
            </div>

            {error && (
                <div className="my-2 rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-600">
                    {error}
                </div>
            )}

            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    <Button size="small"
                        type="primary"

                        onClick={openCreate}
                        disabled={!selectedCode}
                    >
                        新建字典项
                    </Button>
                </div>
                <div className="orbit-table-scroll">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">字典项名称</th>
                                <th className="px-4 py-3">编码</th>
                                <th className="px-4 py-3">描述</th>
                                <th className="px-4 py-3">所属租户</th>
                                <th className="px-4 py-3">状态</th>
                                <th className="px-4 py-3">排序</th>
                                <th className="px-4 py-3 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <ItemRows
                                nodes={items}
                                depth={0}
                                tenantNames={tenantNames}
                                onEdit={openEdit}
                                onDelete={(item) => void handleDelete(item)}
                            />
                            {!loading && items.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                                        {selectedCode ? '暂无字典项' : '请选择数据字典分类'}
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
                title={editing ? '编辑数据字典项' : '新建数据字典项'}
                description={category ? `分类：${category.name}（${category.code}）` : undefined}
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
                            form="item-form"
                            className={buttonPrimaryClassName}
                            disabled={saving}
                        >
                            {saving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <form
                    id="item-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="字典项编码" required>
                            <Input
                                value={form.code}
                                onChange={(event) => setForm({ ...form, code: event.target.value })}
                            />
                        </Field>
                        <Field label="字典项名称" required>
                            <Input
                                value={form.name}
                                onChange={(event) => setForm({ ...form, name: event.target.value })}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="父级字典项">
                            <Select
                                style={{ width: '100%' }}
                                value={form.parentId}
                                onChange={(value) => setForm({ ...form, parentId: value })}
                                options={[
                                    { value: '', label: '无（根字典项）' },
                                    ...parentOptions.map((option) => ({
                                        value: option.id,
                                        label: option.label,
                                    })),
                                ]}
                            />
                        </Field>
                        <Field label="所属租户" hint="为空表示系统通用">
                            <Select
                                style={{ width: '100%' }}
                                value={form.tenantId}
                                onChange={(value) => setForm({ ...form, tenantId: value })}
                                options={[
                                    { value: '', label: '系统通用' },
                                    ...tenants.map((tenant) => ({
                                        value: tenant.id,
                                        label: `${tenant.name}（${tenant.code}）`,
                                    })),
                                ]}
                            />
                        </Field>
                    </div>
                    <Field label="描述">
                        <Input.TextArea
                            rows={3}
                            value={form.description}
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
                                value={form.displayOrder}
                                onChange={(value) => setForm({ ...form, displayOrder: value ?? 0 })}
                            />
                        </Field>
                    </div>
                    {formError && <p className="text-sm text-red-500">{formError}</p>}
                </form>
            </Modal>
        </div>
    );
}

function findItemNode(
    nodes: TreeNode<DictionaryItem>[],
    id: string,
): TreeNode<DictionaryItem> | null {
    for (const node of nodes) {
        if (node.id === id) {
            return node;
        }
        const found = findItemNode(node.children, id);
        if (found) {
            return found;
        }
    }
    return null;
}
