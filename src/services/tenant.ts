import { iamClient } from '@/services/request';
import type { PageResult } from '@/types/common';
import type {
    CreatedTenant,
    Tenant,
    TenantPayload,
    TenantQuotaDefinition,
    TenantQuery,
} from '@/types/tenant';

export const tenantApi = {
    current: () => iamClient.get<Tenant | null>('/api/tenants/current'),

    pagination: (query: TenantQuery) =>
        iamClient.get<PageResult<Tenant>>('/api/tenants', { ...query }),

    create: (payload: TenantPayload) => iamClient.post<CreatedTenant>('/api/tenants', payload),

    update: (payload: TenantPayload) => iamClient.put<Tenant>('/api/tenants', payload),

    updateStatus: (id: string, status: number) =>
        iamClient.put<Tenant>(`/api/tenants/${id}/status`, { status }),

    modules: (id: string) => iamClient.get<string[]>(`/api/tenants/${id}/modules`),

    quotaDefinitions: () => iamClient.get<TenantQuotaDefinition[]>('/api/tenants/quotas'),
};
