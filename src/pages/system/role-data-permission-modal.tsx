import { isSharedTenantAdministrator } from '@/types/role';
import { useEffect, useState } from 'react';
import { Button, Select } from 'antd';
import { Field } from '@/components/form-field';
import Modal from '@/components/modal';
import { getErrorMessage } from '@/services/request';
import { roleApi } from '@/services/role';
import type { Role, RoleDataPermissionOptions, RoleDataPermissions } from '@/types/role';

function selectOptions(items: RoleDataPermissionOptions['areas'], selected: string[]) {
    const ids = new Set(items.map((item) => item.id));
    return [
        ...items.map((item) => ({ value: item.id, label: item.name })),
        ...selected
            .filter((id) => !ids.has(id))
            .map((id) => ({ value: id, label: `已失效（${id}）` })),
    ];
}

/** Renders data authorization for a selected role or the supplied initial role. */
export default function RoleDataPermissionModal({ onClose, initialRoleId }: {
    onClose: () => void;
    initialRoleId?: string;
}) {
    const [roles, setRoles] = useState<Role[]>([]);
    const [rolesLoading, setRolesLoading] = useState(true);
    const [roleId, setRoleId] = useState(initialRoleId);
    const [options, setOptions] = useState<RoleDataPermissionOptions>();
    const [permissions, setPermissions] = useState<RoleDataPermissions>();
    const [loading, setLoading] = useState(Boolean(initialRoleId));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    useEffect(() => {
        let cancelled = false;
        async function loadRoles() {
            const loaded: Role[] = [];
            let pageNumber = 1;
            try {
                while (!cancelled) {
                    const page = await roleApi.pagination({ pageNumber, pageSize: 100 });
                    loaded.push(...page.elements);
                    if (page.elements.length === 0 || loaded.length >= page.total) break;
                    pageNumber += 1;
                }
                if (!cancelled) setRoles(loaded.filter((role) => !isSharedTenantAdministrator(role)));
            } catch (err) {
                if (!cancelled) setError(getErrorMessage(err));
            } finally {
                if (!cancelled) setRolesLoading(false);
            }
        }
        void loadRoles();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!roleId) return;
        let cancelled = false;
        void Promise.all([roleApi.dataPermissions(roleId), roleApi.dataPermissionOptions(roleId)])
            .then(([result, available]) => {
                if (cancelled) return;
                setPermissions(result);
                setOptions(available);
            })
            .catch((err: unknown) => {
                if (!cancelled) setError(getErrorMessage(err));
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [roleId]);

    function selectRole(id: string) {
        setRoleId(id);
        setOptions(undefined);
        setPermissions(undefined);
        setLoading(true);
        setError('');
        setMessage('');
    }

    async function save() {
        if (!roleId || !permissions || saving) return;
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const result = await roleApi.replaceDataPermissions(roleId, permissions);
            setPermissions(result);
            setMessage('数据权限已保存');
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    }

    return (
        <Modal
            open
            title="角色数据授权"
            description="同一角色同时配置组织与区域时，业务数据须同时匹配。两项都留空时，角色没有数据权限。"
            onClose={saving ? () => {} : onClose}
            footer={
                <div className="flex justify-end gap-2">
                    <Button onClick={onClose} disabled={saving}>
                        关闭
                    </Button>
                    <Button
                        type="primary"
                        loading={saving}
                        disabled={!permissions || loading}
                        onClick={() => void save()}
                    >
                        保存
                    </Button>
                </div>
            }
        >
            <div className="space-y-4">
                <Field label="角色" required>
                    <Select
                        className="w-full"
                        placeholder="请选择角色"
                        loading={rolesLoading}
                        disabled={saving || rolesLoading}
                        value={roleId}
                        onChange={selectRole}
                        options={roles.map((role) => ({
                            value: role.id,
                            label: `${role.name}（${role.code}）`,
                        }))}
                    />
                </Field>
                {loading && <p className="text-sm text-gray-500">加载数据权限中…</p>}
                {permissions && options && (
                    <>
                        <Field label="授权组织">
                            <Select
                                className="w-full"
                                mode="multiple"
                                allowClear
                                placeholder="选择组织"
                                disabled={saving}
                                value={permissions.organizationIds}
                                options={selectOptions(
                                    options.organizations,
                                    permissions.organizationIds,
                                )}
                                onChange={(organizationIds) => {
                                    setPermissions({ ...permissions, organizationIds });
                                    setMessage('');
                                }}
                            />
                        </Field>
                        <Field label="授权区域">
                            <Select
                                className="w-full"
                                mode="multiple"
                                allowClear
                                placeholder="选择区域"
                                disabled={saving}
                                value={permissions.areaIds}
                                options={selectOptions(options.areas, permissions.areaIds)}
                                onChange={(areaIds) => {
                                    setPermissions({ ...permissions, areaIds });
                                    setMessage('');
                                }}
                            />
                        </Field>
                    </>
                )}
                {error && (
                    <p role="alert" className="text-sm text-red-600">
                        {error}
                    </p>
                )}
                {message && (
                    <p role="status" className="text-sm text-emerald-600">
                        {message}
                    </p>
                )}
            </div>
        </Modal>
    );
}
