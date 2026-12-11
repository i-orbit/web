export interface Role {
    id: string;
    tenantId: string | null;
    organizationId?: string | null;
    organizationName?: string | null;
    code: string;
    name: string;
    description: string | null;
    status: string | null;
    showOrder: number | null;
    menuIds: string[];
}

export function isSharedTenantAdministrator(role: { tenantId?: string | null; code?: string }) {
    return role.tenantId == null && role.code === 'TENANT_ADMIN';
}

export interface RoleDataPermissions {
    organizationIds: string[];
    areaIds: string[];
}

interface DataPermissionOption {
    id: string;
    name: string;
}

export interface RoleDataPermissionOptions {
    organizations: DataPermissionOption[];
    areas: DataPermissionOption[];
}

export interface SaveRole {
    organizationId?: string | null;
    code: string;
    name: string;
    description?: string;
    status: number;
    showOrder: number;
}
