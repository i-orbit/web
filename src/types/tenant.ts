export interface TenantQuotaDefinition {
    code: string;
    name: string;
    unit: string | null;
    showOrder: number;
}

export interface TenantQuota {
    code: string;
    name: string;
    unit: string | null;
    value: number | null;
}

export interface Tenant {
    id: string;
    code: string;
    name: string;
    shortName: string | null;
    status: number;
    deploymentMode: string | null;
    edition: string | null;
    expiredAt: string | null;
    maxUsers: number | null;
    maxOnlineUsers: number | null;
    quotas: TenantQuota[];
    contactName: string | null;
    contactPhone: string | null;
    contactEmail: string | null;
    address: string | null;
    description: string | null;
    createdAt: string | null;
}

export interface CreatedTenant extends Tenant {
    administratorUsername: string;
    administratorInitialPassword: string;
}

export interface TenantPayload {
    id?: string;
    code: string;
    name: string;
    shortName?: string;
    status?: number;
    deploymentMode?: string;
    edition?: string;
    expiredAt?: string | null;
    contactName: string;
    contactPhone: string;
    contactEmail: string;
    address?: string;
    description?: string;
}

export interface TenantQuery {
    keywords?: string;
    status?: number;
    deploymentMode?: string;
    pageNumber: number;
    pageSize: number;
}

export type TenantOrderType = 'NEW' | 'RENEW' | 'UPGRADE';

export type TenantOrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'REFUNDED';

export interface TenantOrderQuota {
    quotaCode: string;
    quotaValue: number | null;
}

export interface TenantOrder {
    id: string;
    tenantId: string;
    orderNo: string;
    contractNo: string | null;
    contractName: string | null;
    contractAmount: number | null;
    currency: string | null;
    orderType: TenantOrderType;
    status: TenantOrderStatus;
    signedAt: string | null;
    startAt: string | null;
    endAt: string | null;
    paidAt: string | null;
    paymentMethod: string | null;
    contractUrl: string | null;
    remark: string | null;
    quotas: TenantQuota[];
    modules: string[];
    createdAt: string | null;
}

export interface TenantOrderPayload {
    id?: string;
    tenantId: string;
    orderNo: string;
    contractNo?: string;
    contractName?: string;
    contractAmount?: number | null;
    currency?: string;
    orderType: TenantOrderType;
    status: TenantOrderStatus;
    signedAt?: string | null;
    startAt?: string | null;
    endAt?: string | null;
    paidAt?: string | null;
    paymentMethod?: string;
    contractUrl?: string;
    remark?: string;
    quotas?: TenantOrderQuota[];
    modules: string[];
}

export interface TenantOrderQuery {
    tenantId: string;
    pageNumber: number;
    pageSize: number;
}
