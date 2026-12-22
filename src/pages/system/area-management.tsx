import { useConfirmDialog } from '@/components/confirm-dialog';
import { HierarchyNode } from './hierarchy-node';
import { useEffect, useMemo, useState } from 'react';
import { Button, Form, Input, Modal, Select, Descriptions, Empty, Spin, Tree, type TreeDataNode } from 'antd';
import { organizationApi } from '@/services/organization';
import { showRequestError, iamClient } from '@/services/request';
import type { PageResult } from '@/types/common';

const AREA_TYPES = {
    GEOGRAPHIC_REGION: '地理区域',
    FACTORY_SITE: '工厂站点',
    PRODUCTION_AREA: '生产区域',
    OTHER: '其他',
};

interface Area {
    id: string;
    tenantId: string;
    parentId: string | null;
    organizationId: string | null;
    type: keyof typeof AREA_TYPES | null;
    code: string;
    name: string;
    address: string | null;
    description: string | null;
}

/** Loads all visible areas so parents and children can be linked across pages. */
async function loadAreas(): Promise<Area[]> {
    const areas: Area[] = [];
    for (let pageNumber = 1; ; pageNumber++) {
        const { elements, total } = await iamClient.get<PageResult<Area>>('/api/areas', { pageNumber, pageSize: 100 });
        areas.push(...elements);
        if (!elements.length || areas.length >= total) return areas;
    }
}

/** Builds the tree from the supplied areas, keeping nodes with unavailable parents visible. */
function toAreaTree(areas: Area[]): TreeDataNode[] {
    const byId = new Map(areas.map(({ id, name }) => [id, { key: id, title: name, children: [] as TreeDataNode[] }]));
    const roots: TreeDataNode[] = [];
    for (const { id, parentId } of areas) {
        const node = byId.get(id)!;
        const parent = parentId ? byId.get(parentId) : undefined;
        if (parent) parent.children.push(node);
        else roots.push(node);
    }
    return roots;
}

/** Displays the area hierarchy and the selected area's information. */
export default function AreaManagement() {
    const [areas, setAreas] = useState<Area[]>([]);
    const [organizationNames, setOrganizationNames] = useState<Map<string, string>>(new Map());
    const [selectedId, setSelectedId] = useState<string>();
    const [revision, setRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const { confirm, dialog } = useConfirmDialog();
    const [editor, setEditor] = useState<{ target?: Area; parent?: Area }>();
    const [saving, setSaving] = useState(false);
    const [form] = Form.useForm<Omit<Area, 'id'>>();
    const byId = useMemo(() => new Map(areas.map(item => [item.id, item])), [areas]);
    const tree = useMemo(() => toAreaTree(areas), [areas]);
    const area = areas.find(({ id }) => id === (selectedId ?? tree[0]?.key));
    const parentName = areas.find(({ id }) => id === area?.parentId)?.name;

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(false);
        void loadAreas().then((items) => {
            if (cancelled) return;
            setAreas(items);
            setSelectedId((current) => items.some(({ id }) => id === current) ? current : undefined);
        }).catch((err: unknown) => {
            if (!cancelled) {
                setError(true);
                showRequestError(err);
            }
        }).finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [revision]);

    useEffect(() => {
        let cancelled = false;
        void organizationApi.tree().then(({ nodes }) => {
            if (!cancelled) setOrganizationNames(new Map(nodes.map(({ id, name }) => [id, name])));
        }).catch(() => {
            if (!cancelled) setOrganizationNames(new Map());
        });
        return () => { cancelled = true; };
    }, []);

    /** Runs the supplied area request and refreshes the tree, selecting the saved area if available. */
    async function mutate(request: () => Promise<Area | void>): Promise<void> {
        setSaving(true);
        try {
            const saved = await request();
            if (saved) setSelectedId(saved.id);
            setEditor(undefined);
            setRevision(value => value + 1);
        } catch (err) {
            showRequestError(err);
        } finally {
            setSaving(false);
        }
    }

    const target = editor?.target;
    const parent = editor?.parent ?? (target?.parentId ? byId.get(target.parentId) : undefined);
    return (
        <div className="orbit-page orbit-hierarchy-page">
            <section className="orbit-panel min-w-0" aria-label="区域树">
                <div className="orbit-toolbar">
                    <h2 className="font-semibold text-slate-800">区域树</h2>
                    <Button type="primary" size="small" disabled={loading || error || saving}
                        onClick={() => setEditor({})}>新建根区域</Button>
                </div>
                {error ? (
                    <div className="p-4">
                        <Button size="small" onClick={() => setRevision((value) => value + 1)}>重试</Button>
                    </div>
                ) : <Spin spinning={loading}>
                    <div className="min-h-24 overflow-x-auto px-3 pb-4">
                        {tree.length > 0 ? (
                            <Tree key={revision} treeData={tree} showLine blockNode defaultExpandAll
                                titleRender={({ key }) => {
                                    const item = byId.get(String(key))!;
                                    return <HierarchyNode label={item.name} disabled={saving || loading}
                                        onCreate={() => setEditor({ parent: item })}
                                        onEdit={() => setEditor({ target: item })}
                                        onRemove={async () => {
                                            if (await confirm('删除区域', '确认删除区域「' + item.name + '」？')) {
                                                await mutate(() => iamClient.delete<void>('/api/areas/' + encodeURIComponent(item.id)));
                                            }
                                        }} />;
                                }}
                                selectedKeys={area ? [area.id] : []}
                                onSelect={([key]) => { if (key !== undefined) setSelectedId(String(key)); }} />
                        ) : !loading && <Empty description="暂无区域" />}
                    </div>
                </Spin>}
            </section>
            <section className="orbit-panel min-w-0" aria-label="区域详情">
                <div className="orbit-toolbar">
                    <h2 className="break-words font-semibold text-slate-800">{area?.name ?? '区域详情'}</h2>
                </div>
                {loading ? <div className="grid min-h-40 place-items-center"><Spin /></div>
                    : area ? <div className="p-4">
                        <Descriptions size="small" column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2, xxl: 2 }} items={[
                            { key: 'code', label: '区域编码', children: area.code || '—' },
                            { key: 'type', label: '区域类型', children: area.type ? AREA_TYPES[area.type] ?? '—' : '—' },
                            { key: 'parent', label: '上级区域', children: parentName || area.parentId || '—' },
                            { key: 'organization', label: '所属组织', children: area.organizationId
                                ? organizationNames.get(area.organizationId) || area.organizationId : '—' },
                            { key: 'address', label: '地址', span: 'filled', children: area.address || '—' },
                            { key: 'description', label: '描述', span: 'filled',
                                children: <span className="whitespace-pre-wrap break-words">{area.description || '—'}</span> },
                        ]} />
                    </div> : !error && <Empty className="py-4" description="暂无可查看的区域" />}
            </section>
            {dialog}
            <Modal open={!!editor} destroyOnHidden confirmLoading={saving} onCancel={() => setEditor(undefined)}
                title={target ? '编辑区域' : parent ? '新建下级区域' : '新建根区域'} onOk={() => form.submit()}>
                <Form form={form} layout="vertical" preserve={false} initialValues={target ?? { organizationId: parent?.organizationId }}
                    onFinish={fields => {
                        const payload = { ...fields, tenantId: target?.tenantId ?? parent?.tenantId,
                            parentId: target ? target.parentId : parent?.id ?? null, organizationId: fields.organizationId ?? null };
                        void mutate(() => target
                            ? iamClient.put<Area>('/api/areas/' + encodeURIComponent(target.id), payload)
                            : iamClient.post<Area>('/api/areas', payload));
                    }}>
                    <Form.Item label="上级区域"><Input disabled value={parent?.name ?? target?.parentId ?? '—'} /></Form.Item>
                    <Form.Item label="区域名称" name="name" rules={[{ required: true, whitespace: true }]}>
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item label="区域编码" name="code" rules={[{ required: true, whitespace: true }]}>
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item label="区域类型" name="type" rules={[{ required: true }]}>
                        <Select options={Object.entries(AREA_TYPES).map(([value, label]) => ({ value, label }))} />
                    </Form.Item>
                    <Form.Item label="所属组织" name="organizationId">
                        <Select allowClear options={Array.from(organizationNames, ([value, label]) => ({ value, label }))} />
                    </Form.Item>
                    <Form.Item label="地址" name="address"><Input maxLength={512} /></Form.Item>
                    <Form.Item label="描述" name="description"><Input.TextArea rows={3} maxLength={512} /></Form.Item>
                </Form>
            </Modal>
        </div>
    );
}
