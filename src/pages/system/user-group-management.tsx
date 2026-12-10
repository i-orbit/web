import { useEffect, useState, type FormEvent } from 'react';
import { Button, Input, Pagination, Select, Table } from 'antd';
import ConfirmDialog from '@/components/confirm-dialog';
import { Field } from '@/components/form-field';
import Modal from '@/components/modal';
import { getErrorMessage } from '@/services/request';
import { userGroupApi, type SaveUserGroup, type UserGroup, type UserOption } from '@/services/user-group';

const PAGE_SIZE = 20;
const EMPTY_FORM: SaveUserGroup = { name: '', description: '', purpose: '', memberIds: [] };

function userLabel(user: UserOption) {
    return user.name ? `${user.name}（${user.username}）` : user.username;
}

function GroupEditor({ group, onClose, onSaved }: {
    group?: UserGroup;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [form, setForm] = useState<SaveUserGroup>(() => group ? {
        name: group.name,
        description: group.description,
        purpose: group.purpose,
        leaderId: group.leader?.id,
        memberIds: group.members.map((member) => member.id),
    } : EMPTY_FORM);
    const [users, setUsers] = useState(group?.members ?? []);
    const [matches, setMatches] = useState<UserOption[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [searchError, setSearchError] = useState('');

    useEffect(() => {
        let cancelled = false;
        const timer = window.setTimeout(() => {
            userGroupApi.users({ keywords: search.trim(), pageNumber: 1, pageSize: 30 })
                .then((result) => {
                    if (!cancelled) setMatches(result.elements);
                })
                .catch((err: unknown) => {
                    if (!cancelled) setSearchError(getErrorMessage(err));
                })
                .finally(() => {
                    if (!cancelled) setLoading(false);
                });
        }, 200);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [search]);

    const available = new Map([...users, ...matches].map((user) => [user.id, user]));
    const options = Array.from(available.values(), (user) => ({ value: user.id, label: userLabel(user) }));

    function searchUsers(value: string) {
        if (value === search) return;
        setLoading(true);
        setSearchError('');
        setSearch(value);
    }

    function changeMembers(ids: string[]) {
        const memberIds = form.leaderId && !ids.includes(form.leaderId) ? [...ids, form.leaderId] : ids;
        setUsers(memberIds.flatMap((id) => {
            const user = available.get(id);
            return user ? [user] : [];
        }));
        setForm({ ...form, memberIds });
    }

    function changeLeader(leaderId?: string) {
        const leader = leaderId ? available.get(leaderId) : undefined;
        if (leader && !form.memberIds.includes(leader.id)) {
            setUsers([...users, leader]);
            setForm({ ...form, leaderId, memberIds: [...form.memberIds, leader.id] });
        } else {
            setForm({ ...form, leaderId });
        }
    }

    async function save(event: FormEvent) {
        event.preventDefault();
        if (saving || !form.name.trim()) return;
        setSaving(true);
        setError('');
        try {
            await userGroupApi.save(form, group?.id);
            onSaved();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal open title={group ? '编辑用户组' : '新建用户组'} onClose={() => !saving && onClose()}
            footer={
                <div className="flex justify-end gap-2">
                    <Button disabled={saving} onClick={onClose}>取消</Button>
                    <Button type="primary" htmlType="submit" form="user-group-form" loading={saving}
                        disabled={!form.name.trim()}>保存</Button>
                </div>
            }>
            <form id="user-group-form" className="space-y-4" onSubmit={(event) => void save(event)}>
                <Field label="名称" required>
                    <Input aria-label="名称" maxLength={64} value={form.name}
                        onChange={(event) => setForm({ ...form, name: event.target.value })} />
                </Field>
                <Field label="用途">
                    <Input aria-label="用途" maxLength={256} value={form.purpose}
                        onChange={(event) => setForm({ ...form, purpose: event.target.value })} />
                </Field>
                <Field label="描述">
                    <Input.TextArea aria-label="描述" maxLength={512} value={form.description}
                        onChange={(event) => setForm({ ...form, description: event.target.value })} />
                </Field>
                <Field label="组长">
                    <Select aria-label="组长" className="w-full" allowClear showSearch
                        filterOption={false} loading={loading} options={options} value={form.leaderId}
                        onSearch={searchUsers} onChange={changeLeader} disabled={saving}
                        placeholder="按姓名或用户名搜索，组长自动加入组员" />
                </Field>
                <Field label="组员">
                    <Select aria-label="组员" className="w-full" mode="multiple" showSearch
                        filterOption={false} loading={loading} options={options} value={form.memberIds}
                        onSearch={searchUsers} onChange={changeMembers} maxCount={500} disabled={saving}
                        placeholder="按姓名或用户名搜索" />
                </Field>
                {(error || searchError) && <p role="alert" className="text-sm text-red-600">{error || searchError}</p>}
            </form>
        </Modal>
    );
}

export default function UserGroupManagement() {
    const [groups, setGroups] = useState<UserGroup[]>([]);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [keywords, setKeywords] = useState('');
    const [revision, setRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [detailLoading, setDetailLoading] = useState<string>();
    const [selected, setSelected] = useState<UserGroup>();
    const [deleting, setDeleting] = useState<UserGroup>();
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        userGroupApi.list({ keywords, pageNumber: page, pageSize: PAGE_SIZE })
            .then((result) => {
                if (cancelled) return;
                setGroups(result.elements);
                setTotal(result.total);
                if (page > 1 && result.elements.length === 0) setPage(Math.max(1, Math.ceil(result.total / PAGE_SIZE)));
            })
            .catch((err: unknown) => { if (!cancelled) setError(getErrorMessage(err)); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [page, keywords, revision]);

    async function open(id: string) {
        setDetailLoading(id);
        setError('');
        try {
            setSelected(await userGroupApi.get(id));
            setEditing(true);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setDetailLoading(undefined);
        }
    }

    async function remove() {
        if (!deleting || removing) return;
        setRemoving(true);
        setError('');
        try {
            await userGroupApi.remove(deleting.id);
            setRevision((value) => value + 1);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setDeleting(undefined);
            setRemoving(false);
        }
    }

    return (
        <div className="orbit-page">
            <div className="orbit-search">
                <form className="flex flex-wrap items-center gap-3" onSubmit={(event) => {
                    event.preventDefault();
                    const value = new FormData(event.currentTarget).get('keywords');
                    setPage(1);
                    setKeywords(typeof value === 'string' ? value.trim() : '');
                    setRevision((value) => value + 1);
                }}>
                    <div className="orbit-search-field">
                        <label htmlFor="user-group-keywords">关键词:</label>
                        <Input id="user-group-keywords" name="keywords" allowClear className="max-w-xs" placeholder="搜索名称或用途" />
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
            {error && <p role="alert" className="my-2 text-sm text-red-600">{error}</p>}
            <div className="orbit-panel">
                <div className="orbit-toolbar">
                    <Button size="small" type="primary" disabled={Boolean(detailLoading)}
                        onClick={() => { setSelected(undefined); setEditing(true); }}>新建用户组</Button>
                </div>
                <Table rowKey="id" dataSource={groups} loading={loading} pagination={false} scroll={{ x: 'max-content' }} columns={[
                    { title: '名称', dataIndex: 'name' },
                    { title: '用途', dataIndex: 'purpose', render: (value: string) => value || '—' },
                    { title: '描述', dataIndex: 'description', ellipsis: true, render: (value: string) => value || '—' },
                    { title: '组长', dataIndex: 'leader', render: (leader: UserOption | null) => leader ? userLabel(leader) : '—' },
                    { title: '操作', render: (_, group) => (
                        <div className="flex gap-2">
                            <Button type="link" loading={detailLoading === group.id} disabled={Boolean(detailLoading)}
                                onClick={() => void open(group.id)}>编辑</Button>
                            <Button type="link" danger disabled={Boolean(detailLoading)}
                                onClick={() => setDeleting(group)}>删除</Button>
                        </div>
                    ) },
                ]} />
                <Pagination className="orbit-pagination" current={page} total={total} pageSize={PAGE_SIZE}
                    showSizeChanger={false} onChange={setPage} />
            </div>
            {editing && <GroupEditor group={selected} onClose={() => setEditing(false)}
                onSaved={() => { setEditing(false); setRevision((value) => value + 1); }} />}
            <ConfirmDialog open={Boolean(deleting)} title="删除用户组"
                message={`确定删除「${deleting?.name ?? ''}」？`} confirmText="删除" cancelText="取消"
                onConfirm={() => void remove()} onCancel={() => !removing && setDeleting(undefined)} />
        </div>
    );
}
