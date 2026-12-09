import { iamClient } from '@/services/request';
import type { PageResult } from '@/types/common';
import type { CreatedTenant, Tenant, TenantPayload, TenantQuery } from '@/types/tenant';

export const tenantApi = {
    current: () => iamClient.get<Tenant | null>('/api/tenants/current'),

    pagination: (query: TenantQuery) =>
        iamClient.get<PageResult<Tenant>>('/api/tenants', { ...query }),

    create: (payload: TenantPayload) => iamClient.post<CreatedTenant>('/api/tenants', payload),

    update: (payload: TenantPayload) => iamClient.put<Tenant>('/api/tenants', payload),

    updateStatus: (id: string, status: number) =>
        iamClient.put<Tenant>(`/api/tenants/${id}/status`, { status }),

    modules: (id: string) => iamClient.get<string[]>(`/api/tenants/${id}/modules`),

    updateModules: (id: string, modules: string[]) =>
        iamClient.put<string[]>(`/api/tenants/${id}/modules`, { modules }),
};
