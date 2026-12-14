import { useEffect, useMemo, useState } from 'react';
import { ApartmentOutlined, LockOutlined } from '@ant-design/icons';
import { Button, Descriptions, Empty, Form, Input, InputNumber, Select, Spin, Tag, Tree } from 'antd';
import type { TreeDataNode } from 'antd';
import { useConfirmDialog } from '@/components/confirm-dialog';
import { FileUpload } from '@/components/file-upload';
import { SystemFileImage } from '@/components/system-file-image';
import {
    organizationApi,
    type OrganizationDetails,
    type OrganizationFields,
    type OrganizationNode,
    type OrganizationTree,
} from '@/services/organization';
import { getErrorMessage } from '@/services/request';

const TYPES = [
    { value: 1, label: '集团' }, { value: 2, label: '公司' }, { value: 3, label: '工厂' },
    { value: 4, label: '部门' }, { value: 5, label: '班组' }, { value: 6, label: '分公司' },
    { value: 7, label: '车间' }, { value: 8, label: '中心' }, { value: 9, label: '站点' },
    { value: 99, label: '其他' },
];

const STATUS_OPTIONS = [{ value: 1, label: '启用' }, { value: 0, label: '禁用' }];

/** Converts visible organizations into nodes, keeping restricted ancestors expandable. */
function toTreeData(nodes: OrganizationNode[]): TreeDataNode[] {
    const byId = new Map(nodes.map((node) => [node.id, {
        key: node.id,
        title: node.manageable ? node.name : (
            <span className="text-slate-500" title="无管理权限">
                {node.name} <LockOutlined aria-label="无管理权限" />
            </span>
        ),
        selectable: node.manageable,
        children: [] as TreeDataNode[],
    }]));
    const roots: TreeDataNode[] = [];
    for (const node of nodes) {
        const item = byId.get(node.id)!;
        const parent = node.parentId ? byId.get(node.parentId) : undefined;
        if (parent) parent.children.push(item);
        else roots.push(item);
    }
    return roots;
}

const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Validates the allowed raster formats for organization covers. */
function validateCover(file: File): string | undefined {
    const allowed = file.type ? COVER_TYPES.includes(file.type) : /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!allowed) return '请选择 JPG、PNG 或 WebP 图片';
    if (!file.size) return '图片文件不能为空';
    return undefined;
}

/** Renders an organization editor and reports the saved organization through onSaved. */
function OrganizationEditor({ organization, parent, onClose, onSaved }: {
    organization?: OrganizationDetails;
    parent?: OrganizationNode;
    onClose: () => void;
    onSaved: (saved: OrganizationDetails) => void;
}) {
    const [form] = Form.useForm<OrganizationFields>();
    const [saving, setSaving] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const cover = Form.useWatch('cover', form);
    const [error, setError] = useState('');

    /** Saves the submitted organization fields and surfaces server validation errors. */
    async function save(fields: OrganizationFields) {
        if (saving || uploadingCover) return;
        setSaving(true);
        setError('');
        try {
            onSaved(await organizationApi.save({ ...fields, parentId: organization?.parentId ?? parent?.id },
                organization?.id));
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="p-4">
            {parent && <p className="mb-4 text-slate-500">上级组织：{parent.name}</p>}
            <Form form={form} layout="vertical" disabled={saving}
                initialValues={organization ? { ...organization, type: organization.type ?? 99,
                    status: organization.status ?? 1, showOrder: organization.showOrder ?? 0 }
                    : { type: 2, status: 1, showOrder: 0 }}
                onFinish={(fields) => void save(fields)}>
                <div className="grid gap-x-4 sm:grid-cols-2">
                    <Form.Item name="name" label="组织名称" rules={[{ required: true, whitespace: true }]}>
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item name="code" label="组织编码" rules={[{ required: true, whitespace: true }]}>
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item name="shortName" label="组织简称">
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item name="type" label="组织类型" rules={[{ required: true }]}>
                        <Select options={TYPES} />
                    </Form.Item>
                    <Form.Item name="contact" label="联系人">
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item name="leader" label="负责人">
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item name="status" label="状态" rules={[{ required: true }]}>
                        <Select options={STATUS_OPTIONS} />
                    </Form.Item>
                    <Form.Item name="showOrder" label="排序" rules={[{ required: true }]}>
                        <InputNumber min={0} max={2147483647} precision={0} />
                    </Form.Item>
                </div>
                <Form.Item name="cover" label="鸟瞰图">
                    <FileUpload accept={COVER_TYPES.join(',')} buttonText="上传鸟瞰图"
                        disabled={saving} validate={validateCover} onBusyChange={setUploadingCover} />
                </Form.Item>
                {cover && <div className="mb-4"><SystemFileImage value={cover} alt="鸟瞰图预览" /></div>}
                <Form.Item name="address" label="地址">
                    <Input maxLength={512} />
                </Form.Item>
                <Form.Item name="description" label="简介">
                    <Input.TextArea rows={4} maxLength={512} />
                </Form.Item>
                {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
                <div className="flex justify-end gap-2">
                    <Button disabled={saving} onClick={onClose}>取消</Button>
                    <Button type="primary" htmlType="submit" loading={saving} disabled={uploadingCover}>保存</Button>
                </div>
            </Form>
        </div>
    );
}

/** Displays the supplied organization with its cover image and management fields. */
function OrganizationProfile({ organization, parentName }: {
    organization: OrganizationDetails;
    parentName?: string;
}) {
    const cover = organization.cover;
    return (
        <div className="grid gap-4 p-4">
            {cover ? <SystemFileImage value={cover} alt={`${organization.name}鸟瞰图`} /> : (
                <div className="grid min-h-24 place-items-center rounded-sm bg-slate-50 text-slate-500">
                    <span><ApartmentOutlined /> 暂无鸟瞰图</span>
                </div>
            )}
            <Descriptions size="small" column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }} items={[
                { key: 'code', label: '组织编码', children: organization.code || '—' },
                { key: 'shortName', label: '简称', children: organization.shortName || '—' },
                { key: 'parent', label: '上级组织', children: parentName || '—' },
                { key: 'type', label: '组织类型', children: TYPES.find(({ value }) => value === organization.type)?.label ?? '—' },
                { key: 'contact', label: '联系人', children: organization.contact || '—' },
                { key: 'leader', label: '负责人', children: organization.leader || '—' },
                { key: 'status', label: '状态', children: STATUS_OPTIONS.find(({ value }) => value === organization.status)?.label ?? '—' },
                { key: 'showOrder', label: '排序', children: organization.showOrder ?? '—' },
                { key: 'address', label: '地址', span: 'filled', children: organization.address || '—' },
                { key: 'description', label: '简介', span: 'filled',
                    children: <span className="whitespace-pre-wrap break-words">{organization.description || '—'}</span> },
            ]} />
        </div>
    );
}

/** Renders the organization tree and the selected manageable organization's details. */
export default function OrganizationManagement() {
    const [tree, setTree] = useState<OrganizationTree>();
    const [selectedId, setSelectedId] = useState<string>();
    const [detail, setDetail] = useState<OrganizationDetails>();
    const [editor, setEditor] = useState<{ organization?: OrganizationDetails; parent?: OrganizationNode }>();
    const [revision, setRevision] = useState(0);
    const [treeError, setTreeError] = useState('');
    const [detailError, setDetailError] = useState('');
    const [actionError, setActionError] = useState('');
    const [loadingTree, setLoadingTree] = useState(true);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [removing, setRemoving] = useState(false);
    const { confirm, dialog } = useConfirmDialog();

    useEffect(() => {
        let cancelled = false;
        setLoadingTree(true);
        setTreeError('');
        void organizationApi.tree().then((result) => {
            if (cancelled) return;
            setTree(result);
            setSelectedId((current) => result.nodes.some((node) => node.manageable && node.id === current)
                ? current
                : result.nodes.find((node) => node.manageable)?.id);
        }).catch((err: unknown) => {
            if (cancelled) return;
            setTree(undefined);
            setSelectedId(undefined);
            setTreeError(getErrorMessage(err));
        }).finally(() => { if (!cancelled) setLoadingTree(false); });
        return () => { cancelled = true; };
    }, [revision]);

    useEffect(() => {
        setDetail(undefined);
        setDetailError('');
        const canLoad = Boolean(selectedId && tree?.nodes.some((node) => node.id === selectedId && node.manageable));
        setLoadingDetail(canLoad);
        if (!selectedId || !canLoad) return;
        let cancelled = false;
        void organizationApi.get(selectedId).then((result) => {
            if (!cancelled) setDetail(result);
        }).catch((err: unknown) => {
            if (!cancelled) setDetailError(getErrorMessage(err));
        }).finally(() => { if (!cancelled) setLoadingDetail(false); });
        return () => { cancelled = true; };
    }, [selectedId, tree]);

    const treeData = useMemo(() => tree ? toTreeData(tree.nodes) : [], [tree]);
    const selection = tree?.nodes.find((node) => node.id === selectedId && node.manageable);
    const organization = selection && detail?.id === selection.id ? detail : undefined;
    const parentName = tree?.nodes.find((node) => node.id === organization?.parentId)?.name;
    const detailTitle = editor
        ? editor.organization ? '编辑组织' : editor.parent ? '新建下级组织' : '新建根组织'
        : organization?.name ?? '组织详情';

    /** Confirms removal of the supplied organization and reloads the tree when it succeeds. */
    async function remove(target: OrganizationDetails) {
        if (removing || !(await confirm('删除组织', `确认删除组织「${target.name}」？`))) return;
        setRemoving(true);
        setActionError('');
        try {
            await organizationApi.remove(target.id);
            setSelectedId(undefined);
            setRevision((value) => value + 1);
        } catch (err) {
            setActionError(getErrorMessage(err));
        } finally {
            setRemoving(false);
        }
    }

    return (
        <div className="orbit-page orbit-organization-page">
            <section className="orbit-panel min-w-0" aria-label="组织树">
                <div className="orbit-toolbar">
                    <h2 className="font-semibold text-slate-800">组织树</h2>
                </div>
                {treeError ? (
                    <div className="p-4">
                        <p role="alert" className="mb-2 text-sm text-red-600">{treeError}</p>
                        <Button size="small" onClick={() => setRevision((value) => value + 1)}>重试</Button>
                    </div>
                ) : <Spin spinning={loadingTree}>
                    <div className="min-h-24 overflow-x-auto px-3 pb-4">
                        {treeData.length > 0 ? (
                            <Tree key={revision} treeData={treeData} showLine blockNode defaultExpandAll
                                selectable={!editor && !removing}
                                selectedKeys={selectedId ? [selectedId] : []}
                                onSelect={([key]) => {
                                    const id = String(key);
                                    if (tree?.nodes.some((node) => node.id === id && node.manageable)) {
                                        setActionError('');
                                        setSelectedId(id);
                                    }
                                }} />
                        ) : !loadingTree && <Empty description="暂无可管理组织" />}
                    </div>
                </Spin>}
            </section>
            <section className="orbit-panel min-w-0" aria-label="组织详情">
                <div className="orbit-toolbar justify-between">
                    <div className="flex min-w-0 items-center gap-2">
                        <h2 className="break-words font-semibold text-slate-800">{detailTitle}</h2>
                        {!editor && organization?.status === 0 && <Tag>已禁用</Tag>}
                    </div>
                    {!editor && <div className="flex flex-wrap gap-2">
                        {tree?.canCreate && <Button size="small" type="primary" disabled={removing}
                            onClick={() => setEditor({})}>新建根组织</Button>}
                        {organization && <>
                            {tree?.canCreate && <Button size="small" disabled={removing}
                                onClick={() => setEditor({ parent: selection })}>新建下级</Button>}
                            <Button size="small" disabled={removing}
                                onClick={() => setEditor({ organization })}>编辑</Button>
                            {tree?.canCreate && <Button size="small" danger loading={removing}
                                onClick={() => void remove(organization)}>删除</Button>}
                        </>}
                    </div>}
                </div>
                {editor ? <OrganizationEditor {...editor} onClose={() => setEditor(undefined)} onSaved={(saved) => {
                    setEditor(undefined);
                    setActionError('');
                    setSelectedId(saved.id);
                    setRevision((value) => value + 1);
                }} /> : <>
                {actionError && <p role="alert" className="mx-4 text-sm text-red-600">{actionError}</p>}
                {detailError && <p role="alert" className="m-4 text-sm text-red-600">{detailError}</p>}
                {loadingTree || loadingDetail ? <div className="grid min-h-40 place-items-center"><Spin /></div>
                    : organization ? <OrganizationProfile organization={organization} parentName={parentName} />
                    : !detailError && <Empty className="py-4" description="暂无可查看的组织" />}
                </>}
            </section>
            {dialog}
        </div>
    );
}
