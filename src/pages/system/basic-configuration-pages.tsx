import { organizationApi, type OrganizationNode } from '@/services/organization';
import { isSharedTenantAdministrator } from '@/types/role';
import { useEffect, useState, type ReactNode } from 'react';
import { Typography, Button, Descriptions, Form, Input, InputNumber, Select, Table, Tag, Tree } from 'antd';
import type { TableColumnsType } from 'antd';
import Modal from '@/components/modal';
import { SystemFileImage } from '@/components/system-file-image';
import RoleDataPermissionModal from '@/pages/system/role-data-permission-modal';
import { menuApi } from '@/services/menu';
import { showRequestError } from '@/services/request';
import { roleApi } from '@/services/role';
import { userApi } from '@/services/user';
import { useConfirmDialog } from '@/components/confirm-dialog';
import { encryptPassword } from '@/utils/crypto';
import type { ManagedUser, SaveUser } from '@/types/user';
import type { Role, SaveRole } from '@/types/role';
import type { PageResult } from '@/types/common';
import type { MenuNode } from '@/types/menu';

interface DirectoryItem {
    id: string;
    name: string | null;
}

type LoadPage<T> = (query: { pageNumber: number; pageSize: number; keywords?: string; status?: number }) => Promise<PageResult<T>>;

function Directory<T extends DirectoryItem>({ load, columns, actions, searchable, refresh, statusOptions }: {
    load: LoadPage<T>;
    columns: TableColumnsType<T>;
    actions?: ReactNode;
    searchable?: string;
    refresh?: number;
    statusOptions?: { value: number; label: string }[];
}) {
    const [page, setPage] = useState(1);
    const [keywords, setKeywords] = useState('');
    const [status, setStatus] = useState<number>();
    const [statusInput, setStatusInput] = useState<number>();
    const [revision, setRevision] = useState(0);
    const [data, setData] = useState<PageResult<T>>();
    const [loading, setLoading] = useState(true);
    const pageSize = 20;

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        load({ pageNumber: page, pageSize, keywords: keywords || undefined, status })
            .then((result) => {
                if (cancelled) return;
                const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
                if (page > lastPage) setPage(lastPage);
                setData(result);
            })
            .catch((err: unknown) => { if (!cancelled) showRequestError(err); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [load, page, keywords, status, revision, refresh]);

    return (
        <div className="orbit-page">
            {searchable && (
                <div className="orbit-search">
                    <form className="flex flex-wrap items-center gap-3" onSubmit={(event) => {
                        event.preventDefault();
                        const value = new FormData(event.currentTarget).get('keywords');
                        setPage(1);
                        setKeywords(typeof value === 'string' ? value.trim() : '');
                        setStatus(statusInput);
                        setRevision((value) => value + 1);
                    }}>
                        <div className="orbit-search-field">
                            <label htmlFor="directory-keywords">关键词:</label>
                            <Input id="directory-keywords" name="keywords" allowClear className="max-w-xs" placeholder={searchable} />
                        </div>
                        {statusOptions && (
                            <div className="orbit-search-field">
                                <label htmlFor="directory-status">状态:</label>
                                <Select id="directory-status" allowClear placeholder="全部状态" className="w-28"
                                    value={statusInput} onChange={setStatusInput} options={statusOptions} />
                            </div>
                        )}
                        <div className="ms-auto flex gap-2">
                            <Button className="orbit-query-button" htmlType="submit">查询</Button>
                            <Button className="orbit-reset-button" htmlType="reset" onClick={() => {
                                setPage(1);
                                setKeywords('');
                                setStatus(undefined);
                                setStatusInput(undefined);
                                setRevision((value) => value + 1);
                            }}>重置</Button>
                        </div>
                    </form>
                </div>
            )}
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
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        Promise.all([menuApi.current(), menuApi.roleMenuIds(role.id)])
            .then(([nodes, ids]) => {
                if (cancelled) return;
                setMenus(toTreeData(nodes));
                setSelected(ids);
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setError(true);
                    showRequestError(err);
                }
            });
        return () => { cancelled = true; };
    }, [role.id]);

    async function save() {
        if (!selected || saving) return;
        setSaving(true);
        try {
            await menuApi.updateRoleMenus(role.id, selected);
            onClose();
        } catch (err) {
            showRequestError(err);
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
    </Modal>;
}

const ROLE_STATUSES = [{ value: 1, label: '启用' }, { value: 0, label: '禁用' }];
const USER_STATUSES = [
    { value: 0, label: '已初始化' }, { value: 1, label: '正常' }, { value: 2, label: '休假中' },
    { value: 3, label: '出差中' }, { value: 10, label: '已锁定' }, { value: 99, label: '已禁用' },
];

const loadRoles: LoadPage<Role> = ({ status, ...query }) => roleApi.pagination({ ...query, enableStatus: status });

type UserForm = SaveUser & { password?: string };

/** Loads every page of assignable roles for the user editor. */
async function loadAssignableRoles(): Promise<Role[]> {
    const roles: Role[] = [];
    for (let pageNumber = 1; ; pageNumber++) {
        const result = await roleApi.pagination({ pageNumber, pageSize: 100 });
        roles.push(...result.elements);
        if (roles.length >= result.total || !result.elements.length) {
            return roles.filter((role) => !isSharedTenantAdministrator(role));
        }
    }
}

/** Renders the user editor and reports successful saves through onSaved. */
function UserEditor({ user, roles, onClose, onSaved }: {
    user?: ManagedUser;
    roles: Role[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const [form] = Form.useForm<UserForm>();
    const [saving, setSaving] = useState(false);
    const initialValues: UserForm = user
        ? { ...user, email: user.email ?? '', phone: user.phone ?? '', status: user.status ?? undefined,
            roleIds: user.roles?.map((role) => role.id) ?? [] }
        : { username: '', name: '', status: 1, roleIds: [] };

    /** Submits editable account fields and encrypts a supplied password before sending it. */
    async function save(values: UserForm) {
        if (saving) return;
        setSaving(true);
        try {
            await userApi.save({
                id: user?.id, username: values.username.trim(), name: values.name.trim(),
                email: values.email?.trim() ?? '', phone: values.phone?.trim() ?? '',
                status: values.status, roleIds: values.roleIds ?? [],
                encryptedPassword: values.password ? encryptPassword(values.password) : undefined,
            });
            onSaved();
        } catch (err) {
            showRequestError(err);
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal open title={user ? '编辑用户' : '新建用户'} onClose={() => !saving && onClose()}
            footer={<>
                <Button disabled={saving} onClick={onClose}>取消</Button>
                <Button type="primary" loading={saving} onClick={() => form.submit()}>保存</Button>
            </>}>
            <Form form={form} layout="vertical" initialValues={initialValues} disabled={saving}
                onFinish={(values) => void save(values)}>
                <Form.Item name="username" label="用户名" rules={[{ required: true, whitespace: true }]}>
                    <Input maxLength={64} autoComplete="off" />
                </Form.Item>
                <Form.Item name="name" label="姓名" rules={[{ required: true, whitespace: true }]}>
                    <Input maxLength={64} />
                </Form.Item>
                <Form.Item name="email" label="邮箱" rules={[{ type: 'email' }]}>
                    <Input maxLength={128} />
                </Form.Item>
                <Form.Item name="phone" label="手机号">
                    <Input maxLength={32} />
                </Form.Item>
                <Form.Item name="status" label="状态" rules={[{ required: true }]}>
                    <Select options={USER_STATUSES.filter(({ value }) => value === 1 || value === 99 || value === user?.status)} />
                </Form.Item>
                <Form.Item name="roleIds" label="角色">
                    <Select mode="multiple" options={roles.map(({ id, name, code }) => ({ value: id, label: `${name}（${code}）` }))} />
                </Form.Item>
                {!user && <Form.Item name="password" label="初始密码" extra="首次登录时必须修改密码"
                    rules={[{ required: true, min: 8, whitespace: true }]}>
                    <Input.Password autoComplete="new-password" />
                </Form.Item>}
            </Form>
        </Modal>
    );
}

const USER_DATE_FORMAT = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium' });

/** Formats a date returned by the user API, using a placeholder for missing or invalid values. */
function formatUserDate(value?: string | null): string {
    const instant = value ? Date.parse(value) : NaN;
    return Number.isNaN(instant) ? '—' : USER_DATE_FORMAT.format(instant);
}

/** Renders the tenant user directory and account management actions. */
export function UserManagement() {
    const [editor, setEditor] = useState<{ user?: ManagedUser; roles: Role[] }>();
    const [detail, setDetail] = useState<ManagedUser>();
    const [reset, setReset] = useState<{ username: string; temporaryPassword: string }>();
    const [loading, setLoading] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const [error, setError] = useState('');
    const { confirm, dialog } = useConfirmDialog();

    /** Confirms the selected account and displays its generated password until dismissal. */
    async function resetPassword(user: ManagedUser) {
        if (loading || !(await confirm('重置密码', `确认重置「${user.username}」的密码？原密码将立即失效，系统会生成新的临时密码。`))) return;
        setLoading(true);
        try {
            const { temporaryPassword } = await userApi.resetPassword(user.id);
            setReset({ username: user.username, temporaryPassword });
            setRefresh((value) => value + 1);
        } catch (err) {
            showRequestError(err);
        } finally {
            setLoading(false);
        }
    }

    /** Loads the supplied account and displays its current profile and role assignments. */
    async function openDetail(id: string) {
        if (loading) return;
        setLoading(true);
        setError('');
        try {
            setDetail(await userApi.detail(id));
        } catch (err) {
            showRequestError(err);
        } finally {
            setLoading(false);
        }
    }

    /** Loads role choices and, when supplied, the account to edit. */
    async function openEditor(id?: string) {
        if (loading) return;
        setLoading(true);
        setError('');
        try {
            const [user, roles] = await Promise.all([id ? userApi.detail(id) : undefined, loadAssignableRoles()]);
            if (user?.managed === false) {
                setError('当前账号或默认租户管理员请通过个人中心维护。');
                return;
            }
            setEditor({ user, roles });
        } catch (err) {
            showRequestError(err);
        } finally {
            setLoading(false);
        }
    }

    /** Confirms deletion of the supplied user and refreshes the directory on success. */
    async function remove(user: ManagedUser) {
        if (!(await confirm('删除用户', `确认删除用户「${user.name}」？`))) return;
        setLoading(true);
        setError('');
        try {
            await userApi.remove(user.id);
            setRefresh((value) => value + 1);
        } catch (err) {
            showRequestError(err);
        } finally {
            setLoading(false);
        }
    }

    return <>
        <Directory load={userApi.pagination} refresh={refresh} searchable="搜索姓名、用户名、邮箱或手机号"
            statusOptions={USER_STATUSES}
            actions={<Button size="small" type="primary" loading={loading} onClick={() => void openEditor()}>新建用户</Button>}
            columns={[
                { title: '姓名', dataIndex: 'name' },
                { title: '用户名', render: (_, user) => <>{user.username} {user.passwordChangeRequired && <Tag color="gold">未初始化</Tag>}</> },
                { title: '员工编号', render: (_, user) => user.employeeNumber || '—' },
                { title: '邮箱', dataIndex: 'email' },
                { title: '手机号', dataIndex: 'phone' },
                { title: '状态', render: (_, user) => USER_STATUSES.find(({ value }) => value === user.status)?.label ?? '—' },
                { title: '操作', render: (_, user) => <>
                    <Button type="link" disabled={loading} onClick={() => void openDetail(user.id)}>详情</Button>
                    <Button type="link" disabled={loading} onClick={() => void openEditor(user.id)}>编辑</Button>
                    <Button type="link" disabled={loading || user.managed === false} onClick={() => void resetPassword(user)}>重置密码</Button>
                    <Button type="link" danger disabled={loading} onClick={() => void remove(user)}>删除</Button>
                </> },
            ]} />
        {error && <p role="alert" className="m-2 text-sm text-red-600">{error}</p>}
        {detail && (
            <Modal open title="用户详情" onClose={() => setDetail(undefined)}>
                {detail.avatar && <div className="mb-4 w-24">
                    <SystemFileImage value={detail.avatar} alt={`${detail.name}的头像`} />
                </div>}
                <Descriptions column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }} size="small" items={[
                    { key: 'name', label: '姓名', children: detail.name },
                    { key: 'username', label: '用户名', children: detail.username },
                    { key: 'employeeNumber', label: '员工编号', children: detail.employeeNumber || '—' },
                    { key: 'gender', label: '性别', children: detail.genderShowValue || '—' },
                    { key: 'birthday', label: '生日', children: formatUserDate(detail.birthday) },
                    { key: 'status', label: '账号状态', children: USER_STATUSES.find(({ value }) => value === detail.status)?.label ?? '—' },
                    { key: 'email', label: '邮箱', children: detail.email || '—' },
                    { key: 'phone', label: '手机号', children: detail.phone || '—' },
                    { key: 'employmentStatus', label: '人事状态', children: detail.employmentStatusShowValue || '—' },
                    { key: 'hiredAt', label: '入职日期', children: formatUserDate(detail.hiredAt) },
                    { key: 'regularizedAt', label: '转正日期', children: formatUserDate(detail.regularizedAt) },
                    { key: 'terminatedAt', label: '离职日期', children: formatUserDate(detail.terminatedAt) },
                    { key: 'primaryOrganization', label: '默认组织', children: detail.primaryOrganization?.name
                        || detail.defaultOrganization?.name || '—' },
                    { key: 'organizations', label: '所属组织', children: detail.organizations?.map(({ name }) => name).join('、') || '—' },
                    { key: 'primaryPosition', label: '默认岗位', children: detail.primaryPosition?.name || '—' },
                    { key: 'positions', label: '所属岗位', children: detail.positions?.map(({ name }) => name).join('、') || '—' },
                    { key: 'roles', label: '角色', span: 'filled', children: detail.roles?.map(({ name }) => name).join('、') || '—' },
                    { key: 'remark', label: '备注', span: 'filled',
                        children: <span className="whitespace-pre-wrap break-words">{detail.remark || '—'}</span> },
                ]} />
            </Modal>
        )}
        {reset && <Modal open width="sm" title="密码已重置" onClose={() => setReset(undefined)}
            description={`请将临时密码告知「${reset.username}」，用户下次登录时必须修改密码。`}
            footer={<Button type="primary" onClick={() => setReset(undefined)}>我已保存</Button>}>
            <p className="mb-2 text-sm text-gray-600">临时密码仅显示一次，关闭后无法再次查看。</p>
            <div className="rounded-lg bg-slate-50 p-3 break-all">
                <Typography.Text copyable className="font-mono">{reset.temporaryPassword}</Typography.Text>
            </div>
        </Modal>}
        {editor && <UserEditor {...editor} onClose={() => setEditor(undefined)} onSaved={() => {
            setEditor(undefined);
            setRefresh((value) => value + 1);
        }} />}
        {dialog}
    </>;
}

/** Renders role editing fields and reports a successful save through onSaved. */
function RoleEditor({ role, onClose, onSaved }: { role?: Role; onClose: () => void; onSaved: () => void }) {
    const [form] = Form.useForm<SaveRole>();
    const [saving, setSaving] = useState(false);
    const [organizations, setOrganizations] = useState<OrganizationNode[]>();
    const [organizationError, setOrganizationError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void organizationApi.tree().then(({ nodes }) => {
            if (!cancelled) setOrganizations(nodes.filter(({ manageable }) => manageable));
        }).catch((err: unknown) => {
            if (!cancelled) {
                setOrganizationError(true);
                showRequestError(err);
            }
        });
        return () => { cancelled = true; };
    }, []);

    /** Persists the supplied role fields and reports errors in the editor. */
    async function save(values: SaveRole) {
        if (saving) return;
        setSaving(true);
        try {
            await roleApi.save({ ...values, description: values.description ?? '',
                organizationId: organizations ? values.organizationId ?? '' : undefined }, role?.id);
            onSaved();
        } catch (err) {
            showRequestError(err);
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal open title={role ? '编辑角色' : '新建角色'} onClose={() => !saving && onClose()}
            footer={<>
                <Button disabled={saving} onClick={onClose}>取消</Button>
                <Button type="primary" loading={saving} onClick={() => form.submit()}>保存</Button>
            </>}>
            <Form form={form} layout="vertical" disabled={saving}
                initialValues={role ? { ...role, status: role.status === 'DISABLED' ? 0 : 1, showOrder: role.showOrder ?? 0 }
                    : { status: 1, showOrder: 0 }}
                onFinish={(values) => void save(values)}>
                <Form.Item name="name" label="角色名称" rules={[{ required: true, whitespace: true }]}>
                    <Input maxLength={64} />
                </Form.Item>
                <Form.Item name="code" label="角色编码"
                    rules={[{ required: true, pattern: /^[A-Za-z0-9_-]+$/, message: '请输入字母、数字、下划线或连字符' }]}>
                    <Input maxLength={64} />
                </Form.Item>
                <Form.Item name="organizationId" label="所属组织">
                    <Select allowClear showSearch optionFilterProp="label" placeholder="请选择所属组织"
                        loading={!organizations && !organizationError} disabled={!organizations || saving}
                        options={organizations?.map(({ id, name }) => ({ value: id, label: name }))
                            ?? (role?.organizationId ? [{ value: role.organizationId,
                                label: role.organizationName ?? role.organizationId }] : [])} />
                </Form.Item>
                <Form.Item name="description" label="描述">
                    <Input.TextArea maxLength={256} />
                </Form.Item>
                <Form.Item name="status" label="状态" rules={[{ required: true }]}>
                    <Select options={ROLE_STATUSES} />
                </Form.Item>
                <Form.Item name="showOrder" label="排序" rules={[{ required: true }]}>
                    <InputNumber min={0} max={2147483647} precision={0} />
                </Form.Item>
            </Form>
        </Modal>
    );
}

/** Renders the role directory with editing, deletion, and permission actions. */
export function RoleManagement() {
    const [menusRole, setMenusRole] = useState<Role>();
    const [dataRole, setDataRole] = useState<Role>();
    const [editor, setEditor] = useState<{ role?: Role }>();
    const [refresh, setRefresh] = useState(0);
    const [removing, setRemoving] = useState(false);
    const { confirm, dialog } = useConfirmDialog();

    /** Confirms deletion of the supplied role and refreshes the directory on success. */
    async function remove(role: Role) {
        if (!(await confirm('删除角色', `确认删除角色「${role.name}」？`))) return;
        setRemoving(true);
        try {
            await roleApi.remove(role.id);
            setRefresh((value) => value + 1);
        } catch (err) {
            showRequestError(err);
        } finally {
            setRemoving(false);
        }
    }

    return <>
        <Directory load={loadRoles} refresh={refresh} searchable="搜索角色名称、编码或描述" statusOptions={ROLE_STATUSES}
            actions={<>
                <Button size="small" type="primary" onClick={() => setEditor({})}>新建角色</Button>
            </>}
            columns={[
                { title: '角色名称', dataIndex: 'name' },
                { title: '角色编码', dataIndex: 'code' },
                { title: '所属组织', render: (_, role) => role.organizationName || '—' },
                { title: '描述', dataIndex: 'description' },
                { title: '排序', dataIndex: 'showOrder' },
                { title: '状态', render: (_, role) => role.status === 'ENABLED' ? <Tag color="green">启用</Tag> : <Tag>禁用</Tag> },
                { title: '操作', render: (_, role) => isSharedTenantAdministrator(role)
                    ? <span className="text-gray-500">默认角色</span>
                    : <>
                        <Button type="link" onClick={() => setEditor({ role })}>编辑</Button>
                        <Button type="link" onClick={() => setMenusRole(role)}>菜单授权</Button>
                        <Button type="link" onClick={() => setDataRole(role)}>数据授权</Button>
                        <Button type="link" danger disabled={removing} onClick={() => void remove(role)}>删除</Button>
                    </> },
            ]} />
        {menusRole && <RoleMenuPermissions role={menusRole} onClose={() => setMenusRole(undefined)} />}
        {dataRole && <RoleDataPermissionModal initialRoleId={dataRole.id} onClose={() => setDataRole(undefined)} />}
        {editor && <RoleEditor {...editor} onClose={() => setEditor(undefined)} onSaved={() => {
            setEditor(undefined);
            setRefresh((value) => value + 1);
        }} />}
        {dialog}
    </>;
}
