export interface Tenant {
    id: string;
    code: string;
    name: string;
    status: number;
    deploymentMode: string | null;
    edition: string | null;
    expiredAt: string | null;
    maxUsers: number | null;
    maxOnlineUsers: number | null;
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
    status?: number;
    deploymentMode?: string;
    edition?: string;
    expiredAt?: string | null;
    maxUsers?: number | null;
    maxOnlineUsers?: number | null;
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
