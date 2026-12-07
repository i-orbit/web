export interface Role {
    id: string;
    tenantId: string | null;
    code: string;
    name: string;
    description: string | null;
    status: string | null;
    showOrder: number | null;
    menuIds: string[];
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
