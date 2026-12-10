import { isSharedTenantAdministrator } from '@/types/role';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Input, Table, Tree } from 'antd';
import type { TableColumnsType } from 'antd';
import Modal from '@/components/modal';
import RoleDataPermissionModal from '@/pages/system/role-data-permission-modal';
import { menuApi } from '@/services/menu';
import { getErrorMessage, iamClient } from '@/services/request';
import { roleApi } from '@/services/role';
import { userGroupApi } from '@/services/user-group';
import type { PageResult } from '@/types/common';
import type { MenuNode } from '@/types/menu';

interface DirectoryItem {
    id: string;
    name: string | null;
    code?: string;
    username?: string;
    description?: string | null;
    address?: string | null;
}

type LoadPage<T> = (query: { pageNumber: number; pageSize: number; keywords?: string }) => Promise<PageResult<T>>;

function Directory<T extends DirectoryItem>({ load, columns, actions, searchable }: {
    load: LoadPage<T>;
    columns: TableColumnsType<T>;
    actions?: ReactNode;
    searchable?: boolean;
}) {
    const [page, setPage] = useState(1);
    const [keywords, setKeywords] = useState('');
    const [revision, setRevision] = useState(0);
    const [data, setData] = useState<PageResult<T>>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const pageSize = 20;

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError('');
        load({ pageNumber: page, pageSize, keywords: keywords || undefined })
            .then((result) => { if (!cancelled) setData(result); })
            .catch((err: unknown) => { if (!cancelled) setError(getErrorMessage(err)); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [load, page, keywords, revision]);

    return (
        <div className="orbit-page">
            {searchable && (
                <div className="orbit-search">
                    <form className="flex flex-wrap items-center gap-3" onSubmit={(event) => {
                        event.preventDefault();
                        const value = new FormData(event.currentTarget).get('keywords');
                        setPage(1);
                        setKeywords(typeof value === 'string' ? value.trim() : '');
                        setRevision((value) => value + 1);
                    }}>
                        <div className="orbit-search-field">
                            <label htmlFor="directory-keywords">关键词:</label>
                            <Input id="directory-keywords" name="keywords" allowClear className="max-w-xs" placeholder="搜索姓名或用户名" />
                        </div>
                        <div className="ms-auto flex gap-2">
                            <Button className="orbit-query-button" htmlType="submit">查询</Button>
                            <Button className="orbit-reset-button" htmlType="reset" onClick={() => {
                                setPage(1);
                                setKeywords('');
                                setRevision((value) => value + 1);
                            }}>重置</Button>
                        </div>
                    </form>
                </div>
            )}
            {error && <p role="alert" className="my-2 text-sm text-red-600">{error}</p>}
            <div className="orbit-panel">
                {actions && <div className="orbit-toolbar">{actions}</div>}
                <Table rowKey="id" columns={columns} dataSource={data?.elements ?? []} loading={loading}
                    scroll={{ x: 'max-content' }}
                    pagination={{ current: page, pageSize, total: data?.total ?? 0, onChange: setPage,
                        showSizeChanger: false }} />
            </div>
        </div>
    );
}

const loadOrganizations: LoadPage<DirectoryItem> = (query) => iamClient.get('/api/organizations', query);
const loadAreas: LoadPage<DirectoryItem> = (query) => iamClient.get('/api/areas', query);

const nameAndCode: TableColumnsType<DirectoryItem> = [
    { title: '名称', dataIndex: 'name' },
    { title: '编码', dataIndex: 'code' },
];

export function OrganizationManagement() {
    return <Directory load={loadOrganizations}
        columns={[...nameAndCode, { title: '描述', dataIndex: 'description' }]} />;
}

export function AreaManagement() {
    return <Directory load={loadAreas}
        columns={[...nameAndCode, { title: '地址', dataIndex: 'address' }, { title: '描述', dataIndex: 'description' }]} />;
}

export function UserManagement() {
    return <Directory load={userGroupApi.users} searchable
        columns={[{ title: '姓名', dataIndex: 'name' }, { title: '用户名', dataIndex: 'username' }]} />;
}

function toTreeData(menus: MenuNode[]): { key: string; title: string; children: ReturnType<typeof toTreeData> }[] {
    return menus
        .filter((menu) => menu.status === 1 && menu.visible === 1)
        .map((menu) => ({ key: menu.id, title: menu.name, children: toTreeData(menu.children) }));
}

function RoleMenuPermissions({ role, onClose }: {
    role: { id: string; name: string };
    onClose: () => void;
}) {
    const [menus, setMenus] = useState<ReturnType<typeof toTreeData>>([]);
    const [selected, setSelected] = useState<string[]>();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        Promise.all([menuApi.current(), menuApi.roleMenuIds(role.id)])
            .then(([nodes, ids]) => {
                if (cancelled) return;
                setMenus(toTreeData(nodes));
                setSelected(ids);
            })
            .catch((err: unknown) => { if (!cancelled) setError(getErrorMessage(err)); });
        return () => { cancelled = true; };
    }, [role.id]);

    async function save() {
        if (!selected || saving) return;
        setSaving(true);
        setError('');
        try {
            await menuApi.updateRoleMenus(role.id, selected);
            onClose();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    return <Modal open title={`菜单授权 · ${role.name}`} onClose={() => !saving && onClose()}
        footer={<Button type="primary" loading={saving} disabled={!selected} onClick={() => void save()}>保存</Button>}>
        {selected && <Tree checkable checkStrictly disabled={saving} defaultExpandAll treeData={menus}
            checkedKeys={selected}
            onCheck={(keys) => setSelected((Array.isArray(keys) ? keys : keys.checked).map(String))} />}
        {!selected && !error && <p>加载菜单中…</p>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </Modal>;
}

export function RoleManagement() {
    const [menusRole, setMenusRole] = useState<{ id: string; name: string }>();
    const [dataOpen, setDataOpen] = useState(false);
    return <>
        <Directory load={roleApi.pagination}
            actions={<Button size="small" onClick={() => setDataOpen(true)}>角色数据授权</Button>}
            columns={[
                { title: '角色名称', dataIndex: 'name' },
                { title: '角色编码', dataIndex: 'code' },
                { title: '描述', dataIndex: 'description' },
                { title: '操作', render: (_, role) => isSharedTenantAdministrator(role)
                    ? <span className="text-gray-500">默认角色</span>
                    : <Button type="link" onClick={() => setMenusRole(role)}>菜单授权</Button> },
            ]} />
        {menusRole && <RoleMenuPermissions role={menusRole} onClose={() => setMenusRole(undefined)} />}
        {dataOpen && <RoleDataPermissionModal onClose={() => setDataOpen(false)} />}
    </>;
}
