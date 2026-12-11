import { iamClient } from '@/services/request';
import type { AffectedResult, PageResult } from '@/types/common';
import type { Role, RoleDataPermissions, RoleDataPermissionOptions, SaveRole } from '@/types/role';

export interface RoleQueryParams {
    keywords?: string;
    enableStatus?: number;
    tenantId?: string;
    pageNumber?: number;
    pageSize?: number;
}

export const roleApi = {
    save: (payload: SaveRole, id?: string) => id
        ? iamClient.put<Role>(`/api/roles/${encodeURIComponent(id)}`, payload)
        : iamClient.post<Role>('/api/roles', payload),

    remove: (id: string) => iamClient.delete<AffectedResult>(`/api/roles/${encodeURIComponent(id)}`),

    dataPermissions: (id: string) =>
        iamClient.get<RoleDataPermissions>(`/api/roles/${encodeURIComponent(id)}/data-permissions`),
    dataPermissionOptions: (id: string) =>
        iamClient.get<RoleDataPermissionOptions>(
            `/api/roles/${encodeURIComponent(id)}/data-permissions/options`,
        ),
    replaceDataPermissions: (id: string, permissions: RoleDataPermissions) =>
        iamClient.put<RoleDataPermissions>(
            `/api/roles/${encodeURIComponent(id)}/data-permissions`,
            permissions,
        ),
    pagination: (params: RoleQueryParams = {}) =>
        iamClient.get<PageResult<Role>>('/api/roles', {
            pageNumber: 1,
            pageSize: 100,
            ...params,
        }),
};
