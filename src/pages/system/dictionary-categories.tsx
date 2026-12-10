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
import type { DictionaryCategory, DictionaryCategoryPayload } from '@/types/dictionary';

interface CategoryTreeNode extends DictionaryCategory {
    children: CategoryTreeNode[];
}

function buildTree(list: DictionaryCategory[]): CategoryTreeNode[] {
    const nodes = new Map<string, CategoryTreeNode>();
    list.forEach((item) => nodes.set(item.id, { ...item, children: [] }));
    const roots: CategoryTreeNode[] = [];
    nodes.forEach((node) => {
        const parent = node.parentId ? nodes.get(node.parentId) : undefined;
        if (parent) {
            parent.children.push(node);
        } else {
            roots.push(node);
        }
    });
    return roots;
}

function collectCategoryIds(node: DictionaryCategory, list: DictionaryCategory[]): string[] {
    const ids = [node.id];
    let changed = true;
    while (changed) {
        changed = false;
        list.forEach((item) => {
            if (item.parentId && ids.includes(item.parentId) && !ids.includes(item.id)) {
                ids.push(item.id);
                changed = true;
            }
        });
    }
    return ids;
}

interface CategoryFormState {
    parentId: string;
    code: string;
    name: string;
    description: string;
    displayOrder: number;
    status: number;
    maxAllowedLevel: number;
}

const EMPTY_FORM: CategoryFormState = {
    parentId: '',
    code: '',
    name: '',
    description: '',
    displayOrder: 0,
    status: 1,
    maxAllowedLevel: -1,
};

function CategoryRows({
    nodes,
    depth,
    onEdit,
    onDelete,
}: {
    nodes: CategoryTreeNode[];
    depth: number;
    onEdit: (node: DictionaryCategory) => void;
    onDelete: (node: DictionaryCategory) => void;
}) {
    return (
        <>
            {nodes.map((node) => (
                <CategoryRow
                    key={node.id}
                    node={node}
                    depth={depth}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            ))}
        </>
    );
}

function CategoryRow({
    node,
    depth,
    onEdit,
    onDelete,
}: {
    node: CategoryTreeNode;
    depth: number;
    onEdit: (node: DictionaryCategory) => void;
    onDelete: (node: DictionaryCategory) => void;
}) {
    const [open, setOpen] = useState(true);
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
                                onClick={() => setOpen((value) => !value)}
                            >
                                {open ? '▾' : '▸'}
                            </button>
                        ) : (
                            <span className="w-4" />
                        )}
                        <span className="font-medium text-gray-900">{node.name}</span>
                    </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-gray-600">{node.code}</td>
                <td className="max-w-xs truncate px-4 py-3 text-gray-500">
                    {node.description || '—'}
                </td>
                <td className="px-4 py-3">
                    <StatusBadge status={node.status} />
                </td>
                <td className="px-4 py-3 text-gray-500">{node.displayOrder}</td>
                <td className="px-4 py-3 text-gray-500">
                    {node.maxAllowedLevel < 0 ? '不限制' : `${node.maxAllowedLevel} 级`}
                </td>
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
                        className={`${buttonLinkClassName} ml-4 text-red-600 hover:text-red-500`}
                        onClick={() => onDelete(node)}
                    >
                        删除
                    </button>
                </td>
            </tr>
            {open && node.children.length > 0 && (
                <CategoryRows
                    nodes={node.children}
                    depth={depth + 1}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            )}
        </>
    );
}

export default function DictionaryCategories() {
    const { confirm, dialog } = useConfirmDialog();
    const [categories, setCategories] = useState<DictionaryCategory[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<DictionaryCategory | null>(null);
    const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            setCategories(await dictionaryApi.categories());
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const tree = useMemo(() => buildTree(categories), [categories]);

    const parentOptions = useMemo(() => {
        const excluded = editing
            ? new Set(collectCategoryIds(editing, categories))
            : new Set<string>();
        return categories.filter((item) => !excluded.has(item.id));
    }, [categories, editing]);

    function openCreate() {
        setEditing(null);
        setForm({ ...EMPTY_FORM });
        setFormError('');
        setFormOpen(true);
    }

    function openEdit(item: DictionaryCategory) {
        setEditing(item);
        setForm({
            parentId: item.parentId || '',
            code: item.code,
            name: item.name,
            description: item.description || '',
            displayOrder: item.displayOrder,
            status: item.status,
            maxAllowedLevel: item.maxAllowedLevel,
        });
        setFormError('');
        setFormOpen(true);
    }

    async function handleSubmit(event: FormEvent) {
        event.preventDefault();
        if (!form.code.trim() || !form.name.trim()) {
            setFormError('分类编码和分类名称不能为空');
            return;
        }
        setSaving(true);
        setFormError('');
        try {
            const payload: DictionaryCategoryPayload = {
                id: editing?.id,
                parentId: form.parentId || null,
                code: form.code.trim(),
                name: form.name.trim(),
                description: form.description.trim() || undefined,
                displayOrder: form.displayOrder,
                status: form.status,
                maxAllowedLevel: form.maxAllowedLevel,
            };
            if (editing) {
                await dictionaryApi.updateCategory(payload);
            } else {
                await dictionaryApi.createCategory(payload);
            }
            setFormOpen(false);
            await load();
        } catch (err) {
            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete(item: DictionaryCategory) {
        if (
            !(await confirm('删除数据字典分类', `确认删除数据字典分类「${item.name}」？存在子分类或字典项时无法删除。`))
        ) {
            return;
        }
        try {
            await dictionaryApi.removeCategory(item.id);
            await load();
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    return (
        <div className="orbit-page">
            {dialog}
            {error && (
                <div className="mb-2 rounded-[3px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-600">
                    {error}
                </div>
            )}

            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    <Button size="small" type="primary" onClick={openCreate}>
                        新建分类
                    </Button>
                    <span className="ml-auto text-xs text-[#999]">共 {categories.length} 条</span>
                </div>
                <div className="orbit-table-scroll">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                            <tr>
                                <th className="px-4 py-3">分类名称</th>
                                <th className="px-4 py-3">分类编码</th>
                                <th className="px-4 py-3">描述</th>
                                <th className="px-4 py-3">状态</th>
                                <th className="px-4 py-3">排序</th>
                                <th className="px-4 py-3">最大层级</th>
                                <th className="px-4 py-3 text-right">操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <CategoryRows
                                nodes={tree}
                                depth={0}
                                onEdit={openEdit}
                                onDelete={(item) => void handleDelete(item)}
                            />
                            {!loading && categories.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                                        暂无数据字典分类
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
                title={editing ? '编辑数据字典分类' : '新建数据字典分类'}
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
                            form="category-form"
                            className={buttonPrimaryClassName}
                            disabled={saving}
                        >
                            {saving ? '保存中...' : '保存'}
                        </button>
                    </>
                }
            >
                <form
                    id="category-form"
                    className="space-y-4"
                    onSubmit={(event) => void handleSubmit(event)}
                >
                    <div className="grid grid-cols-2 gap-4">
                        <Field label="分类编码" required>
                            <Input
                                value={form.code}
                                onChange={(event) => setForm({ ...form, code: event.target.value })}
                            />
                        </Field>
                        <Field label="分类名称" required>
                            <Input
                                value={form.name}
                                onChange={(event) => setForm({ ...form, name: event.target.value })}
                            />
                        </Field>
                    </div>
                    <Field label="父级分类">
                        <Select
                            style={{ width: '100%' }}
                            value={form.parentId}
                            onChange={(value) => setForm({ ...form, parentId: value })}
                            options={[
                                { value: '', label: '无（根分类）' },
                                ...parentOptions.map((item) => ({
                                    value: item.id,
                                    label: `${item.name}（${item.code}）`,
                                })),
                            ]}
                        />
                    </Field>
                    <Field label="描述">
                        <Input.TextArea
                            rows={3}
                            value={form.description}
                            onChange={(event) =>
                                setForm({ ...form, description: event.target.value })
                            }
                        />
                    </Field>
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
                        <Field label="排序">
                            <InputNumber
                                style={{ width: '100%' }}
                                min={0}
                                value={form.displayOrder}
                                onChange={(value) => setForm({ ...form, displayOrder: value ?? 0 })}
                            />
                        </Field>
                        <Field label="最大层级" hint="-1 表示不限制">
                            <InputNumber
                                style={{ width: '100%' }}
                                min={-1}
                                value={form.maxAllowedLevel}
                                onChange={(value) =>
                                    setForm({ ...form, maxAllowedLevel: value ?? -1 })
                                }
                            />
                        </Field>
                    </div>
                    {formError && <p className="text-sm text-red-500">{formError}</p>}
                </form>
            </Modal>
        </div>
    );
}
