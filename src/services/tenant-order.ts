import { iamClient } from '@/services/request';
import type { PageResult } from '@/types/common';
import type { TenantOrder, TenantOrderPayload, TenantOrderQuery } from '@/types/tenant';

export const tenantOrderApi = {
    pagination: (query: TenantOrderQuery) =>
        iamClient.get<PageResult<TenantOrder>>('/api/tenant-orders', { ...query }),

    create: (payload: TenantOrderPayload) =>
        iamClient.post<TenantOrder>('/api/tenant-orders', payload),

    update: (payload: TenantOrderPayload) =>
        iamClient.put<TenantOrder>('/api/tenant-orders', payload),
};
