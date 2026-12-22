import { useConfirmDialog } from '@/components/confirm-dialog';
import { HierarchyNode } from './hierarchy-node';
import { useEffect, useState } from 'react';
import { Button, Descriptions, Empty, Form, Input, Modal, Popconfirm, Select, Spin, Table, Tree, type TreeDataNode } from 'antd';
import { organizationApi, type OrganizationNode } from '@/services/organization';
import { iamClient, showRequestError } from '@/services/request';
import { userApi } from '@/services/user';
import type { ManagedUser } from '@/types/user';

interface Position {
    id: string;
    organizationId: string;
    name: string;
    code: string;
    description?: string;
    responsibilities?: string;
    memberCount: number;
}

type Fields = Omit<Position, 'id' | 'memberCount'>;
type Member = Pick<ManagedUser, 'id' | 'name' | 'username' | 'employeeNumber'>;
const path = '/api/positions';

/** Returns the visible organization hierarchy with position leaves and their member counts. */
function hierarchy(nodes: OrganizationNode[], positions: Position[]): TreeDataNode[] {
    const groups = new Map(nodes.map(({ id, name }) => [id, {
        key: 'org:' + id, title: name, children: [] as TreeDataNode[],
    }]));
    const roots: TreeDataNode[] = [];
    for (const { id, parentId } of nodes) {
        const parent = parentId && groups.get(parentId);
        (parent ? parent.children : roots).push(groups.get(id)!);
    }
    for (const item of positions) {
        groups.get(item.organizationId)?.children.push({
            key: item.id, title: item.name + ' (' + item.memberCount + ')', isLeaf: true,
        });
    }
    return roots;
}

/** Displays the tenant's positions and manages the selected position and its members. */
export default function PositionManagement() {
    const [nodes, setNodes] = useState<OrganizationNode[]>([]);
    const [positions, setPositions] = useState<Position[]>([]);
    const [selected, select] = useState('');
    const [revision, refresh] = useState(0);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [dialog, setDialog] = useState<'create' | 'edit' | 'assign'>();
    const [form] = Form.useForm<Fields>();
    const [members, setMembers] = useState<Member[]>();
    const [memberError, setMemberError] = useState(false);
    const [query, setQuery] = useState({ pageNumber: 1, keywords: '' });
    const [users, setUsers] = useState<{ elements: Member[]; total: number }>();
    const position = positions.find(item => item.id === selected);
    const organizationId = position?.organizationId ?? selected.slice(4);
    const organization = nodes.find(item => item.id === organizationId);
    const memberPath = path + '/' + selected + '/members';

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setFailed(false);
        void Promise.all([organizationApi.tree(), iamClient.get<Position[]>(path)]).then(([tree, items]) => {
            if (cancelled) return;
            const ids = new Set(tree.nodes.map(node => node.id));
            const visible = items.filter(item => ids.has(item.organizationId));
            setNodes(tree.nodes);
            setPositions(visible);
            select(current => visible.some(item => item.id === current) || (current.startsWith('org:') && ids.has(current.slice(4)))
                ? current : visible[0]?.id ?? (tree.nodes.length ? 'org:' + tree.nodes[0].id : ''));
        }).catch(error => {
            if (!cancelled) { setFailed(true); showRequestError(error); }
        }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [revision]);

    useEffect(() => {
        if (!position) return;
        let cancelled = false;
        setMembers(undefined);
        setMemberError(false);
        void iamClient.get<Member[]>(memberPath).then(data => {
            if (!cancelled) setMembers(data);
        }).catch(error => {
            if (!cancelled) { setMemberError(true); showRequestError(error); }
        });
        return () => { cancelled = true; };
    }, [position, memberPath]);

    useEffect(() => {
        if (dialog !== 'assign') return;
        let cancelled = false;
        setUsers(undefined);
        void userApi.pagination({ ...query, pageSize: 8 }).then(page => {
            if (!cancelled) setUsers(page);
        }).catch(error => {
            if (!cancelled) { setDialog(undefined); showRequestError(error); }
        });
        return () => { cancelled = true; };
    }, [dialog, query]);

    /** Runs a mutation and refreshes both panels, selecting any newly saved position. */
    async function mutate(request: () => Promise<unknown>): Promise<void> {
        setSaving(true);
        try {
            const result = await request();
            if (result && typeof result === 'object' && 'id' in result) select(String(result.id));
            setDialog(undefined);
            refresh(value => value + 1);
        } catch (error) {
            showRequestError(error);
        } finally {
            setSaving(false);
        }
    }

    const columns = [
        { title: '姓名', dataIndex: 'name' },
        { title: '工号', dataIndex: 'employeeNumber' },
        { title: '用户名', dataIndex: 'username' },
    ];
    const retry = <Button onClick={() => refresh(value => value + 1)}>重试</Button>;
    const { confirm, dialog: confirmation } = useConfirmDialog();
    const byId = new Map(positions.map(item => [item.id, item]));
    const editing = dialog === 'edit';

    return <div className="orbit-page orbit-hierarchy-page">
        <section className="orbit-panel min-w-0" aria-label="组织与岗位">
            <div className="orbit-toolbar">
                <h2 className="font-semibold text-slate-800">组织与岗位</h2>
                <Button size="small" type="primary" disabled={!organization || failed || loading || saving}
                    onClick={() => setDialog('create')}>新建岗位</Button>
            </div>
            <div className="min-h-24 overflow-x-auto px-3 pb-4">
                {failed ? retry : loading ? <Spin /> : nodes.length ?
                    <Tree showLine blockNode defaultExpandAll treeData={hierarchy(nodes, positions)}
                        titleRender={({ key, title }) => {
                            const item = byId.get(String(key));
                            return item ? <HierarchyNode label={String(title)} disabled={saving}
                                onEdit={() => { select(item.id); setDialog('edit'); }}
                                removeReason={item.memberCount ? '请先移除岗位人员' : undefined}
                                onRemove={async () => {
                                    if (await confirm('删除岗位', '确认删除岗位「' + item.name + '」？')) {
                                        await mutate(() => iamClient.delete(path + '/' + item.id));
                                    }
                                }} />
                                : <HierarchyNode label={String(title)} createLabel="新建岗位" disabled={saving}
                                    onCreate={() => { select(String(key)); setDialog('create'); }} />;
                        }}
                        selectedKeys={[selected]} onSelect={([key]) => { if (key !== undefined) select(String(key)); }} />
                    : <Empty description="暂无组织" />}
            </div>
        </section>
        <section className="orbit-panel min-w-0" aria-label="岗位详情">
            <div className="orbit-toolbar">
                <h2 className="font-semibold text-slate-800">{position?.name ?? '岗位详情'}</h2>
            </div>
            {loading ? <div className="grid min-h-40 place-items-center"><Spin /></div> : failed ? null : position ?
                <div className="p-4">
                    <Descriptions size="small" column={{ xs: 1, sm: 2 }} items={[
                        { key: 'org', label: '所属组织', children: organization?.name, span: 'filled' },
                        { key: 'name', label: '岗位名称', children: position.name },
                        { key: 'code', label: '岗位编码', children: position.code },
                        { key: 'description', label: '岗位介绍', span: 'filled', children:
                            <span className="whitespace-pre-wrap break-words">{position.description || '—'}</span> },
                        { key: 'duties', label: '岗位职责', span: 'filled', children:
                            <span className="whitespace-pre-wrap break-words">{position.responsibilities || '—'}</span> },
                    ]} />
                    <div className="mb-3 mt-6 flex items-center justify-between">
                        <h3 className="font-semibold text-slate-800">岗位人员</h3>
                        <Button size="small" disabled={!members || saving} onClick={() => {
                            setQuery({ keywords: '', pageNumber: 1 });
                            setDialog('assign');
                        }}>添加人员</Button>
                    </div>
                    {memberError ? retry : <Table<Member> key={selected} size="small" rowKey="id" loading={!members}
                        dataSource={members ?? []} scroll={{ x: 420 }} pagination={{ hideOnSinglePage: true }}
                        columns={[...columns, { title: '操作', render: (_, user) =>
                            <Popconfirm title="确认从岗位移除该人员？"
                                onConfirm={() => mutate(() => iamClient.delete(memberPath + '/' + user.id))}>
                                <Button type="link" danger size="small" disabled={saving}>移除</Button>
                            </Popconfirm> }]} />}
                </div> : <Empty className="py-4" description={organization ? '请选择岗位或在当前组织新建岗位' : '暂无岗位'} />}
        </section>
        {confirmation}
        <Modal open={editing || dialog === 'create'} title={editing ? '编辑岗位' : '新建岗位'} destroyOnHidden
            onCancel={() => setDialog(undefined)} confirmLoading={saving} onOk={() => form.submit()}>
            <Form form={form} layout="vertical" preserve={false} initialValues={editing ? position : { organizationId }}
                onFinish={fields => mutate(() => editing ? iamClient.put(path + '/' + selected, fields) : iamClient.post(path, fields))}>
                <Form.Item label="所属组织" name="organizationId" rules={[{ required: true }]}>
                    <Select options={nodes.map(node => ({ value: node.id, label: node.name }))} />
                </Form.Item>
                <Form.Item label="岗位名称" name="name" rules={[{ required: true, whitespace: true }]}>
                    <Input maxLength={64} />
                </Form.Item>
                <Form.Item label="岗位编码" name="code" rules={[{ required: true, whitespace: true }]}>
                    <Input maxLength={64} />
                </Form.Item>
                <Form.Item label="岗位介绍" name="description"><Input.TextArea maxLength={512} rows={3} /></Form.Item>
                <Form.Item label="岗位职责" name="responsibilities"><Input.TextArea maxLength={2000} rows={4} /></Form.Item>
            </Form>
        </Modal>
        <Modal open={dialog === 'assign'} title="添加人员" footer={null} destroyOnHidden onCancel={() => setDialog(undefined)}>
            <Input.Search className="mb-3" allowClear placeholder="搜索姓名或用户名"
                onSearch={keywords => setQuery({ keywords, pageNumber: 1 })} />
            <Table<Member> size="small" rowKey="id" loading={!users} dataSource={users?.elements ?? []}
                pagination={{ current: query.pageNumber, total: users?.total, pageSize: 8, showSizeChanger: false,
                    onChange: pageNumber => setQuery({ ...query, pageNumber }) }}
                columns={[...columns, { title: '操作', render: (_, user) => members?.some(item => item.id === user.id)
                    ? '已添加' : <Button size="small" disabled={saving}
                        onClick={() => mutate(() => iamClient.put(memberPath + '/' + user.id))}>添加</Button> }]} />
        </Modal>
    </div>;
}
