import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '@/components/Modal';
import {
  Field,
  StatusBadge,
  buttonLinkClassName,
  buttonPrimaryClassName,
  buttonSecondaryClassName,
  inputClassName,
} from '@/components/FormField';
import { moduleApi } from '@/services/module';
import { getErrorMessage } from '@/services/request';
import type { Module, ModulePayload } from '@/types/module';
import { formatDateTime } from '@/utils/format';

const EMPTY_FORM: ModulePayload = {
  code: '',
  name: '',
  description: '',
  status: 1,
  showOrder: 0,
};

export default function ModuleManagement() {
  const navigate = useNavigate();
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [keywords, setKeywords] = useState('');
  const [status, setStatus] = useState('');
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
    const keyword = keywords.trim().toLowerCase();
    return modules.filter((item) => {
      const matchesKeyword =
        !keyword ||
        item.code.toLowerCase().includes(keyword) ||
        item.name.toLowerCase().includes(keyword) ||
        (item.description || '').toLowerCase().includes(keyword);
      const matchesStatus = status === '' || item.status === Number(status);
      return matchesKeyword && matchesStatus;
    });
  }, [modules, keywords, status]);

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
    if (!window.confirm(`确认删除功能模块「${item.name}」？已被菜单或租户使用的模块无法删除。`)) {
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
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">功能模块管理</h1>
          <p className="mt-1 text-sm text-gray-500">
            功能模块是正常菜单的归属单元，租户开通模块后才能配置对应菜单。
          </p>
        </div>
        <button type="button" className={buttonPrimaryClassName} onClick={openCreate}>
          新建模块
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          className={`${inputClassName} max-w-xs`}
          placeholder="搜索编码 / 名称 / 描述"
          value={keywords}
          onChange={(event) => setKeywords(event.target.value)}
        />
        <select
          className={`${inputClassName} max-w-[140px]`}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">全部状态</option>
          <option value="1">启用</option>
          <option value="0">禁用</option>
        </select>
        <span className="text-sm text-gray-400">共 {filtered.length} 条</span>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3">模块编码</th>
              <th className="px-4 py-3">模块名称</th>
              <th className="px-4 py-3">描述</th>
              <th className="px-4 py-3">状态</th>
              <th className="px-4 py-3">排序</th>
              <th className="px-4 py-3">创建时间</th>
              <th className="px-4 py-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id} className="border-t border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-gray-700">{item.code}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{item.name}</td>
                <td className="max-w-xs truncate px-4 py-3 text-gray-500">
                  {item.description || '—'}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={item.status} />
                </td>
                <td className="px-4 py-3 text-gray-500">{item.showOrder}</td>
                <td className="px-4 py-3 text-gray-500">{formatDateTime(item.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    className={buttonLinkClassName}
                    onClick={() =>
                      navigate(`/system/modules/${encodeURIComponent(item.code)}/standard-menus`)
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
                <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                  暂无功能模块
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {loading && <div className="px-4 py-6 text-center text-sm text-gray-400">加载中...</div>}
      </div>

      <Modal
        open={formOpen}
        title={editingId ? '编辑功能模块' : '新建功能模块'}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" className={buttonSecondaryClassName} onClick={() => setFormOpen(false)}>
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
        <form id="module-form" className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          <Field label="模块编码" required hint="保存后作为菜单关联标识，建议使用大写字母和下划线">
            <input
              className={inputClassName}
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value })}
            />
          </Field>
          <Field label="模块名称" required>
            <input
              className={inputClassName}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <Field label="模块描述">
            <textarea
              className={`${inputClassName} min-h-20`}
              value={form.description || ''}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="状态">
              <select
                className={inputClassName}
                value={form.status}
                onChange={(event) => setForm({ ...form, status: Number(event.target.value) })}
              >
                <option value={1}>启用</option>
                <option value={0}>禁用</option>
              </select>
            </Field>
            <Field label="排序">
              <input
                type="number"
                className={inputClassName}
                value={form.showOrder}
                onChange={(event) => setForm({ ...form, showOrder: Number(event.target.value) })}
              />
            </Field>
          </div>
          {formError && <p className="text-sm text-red-500">{formError}</p>}
        </form>
      </Modal>
    </div>
  );
}
