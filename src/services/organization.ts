import { iamClient } from '@/services/request';
import type { AffectedResult } from '@/types/common';

export interface OrganizationNode {
    id: string;
    parentId: string | null;
    name: string;
    manageable: boolean;
}

export interface OrganizationTree {
    nodes: OrganizationNode[];
    canCreate: boolean;
}

export interface OrganizationFields {
    parentId?: string | null;
    code: string;
    name: string;
    shortName?: string | null;
    type: number | null;
    status: number | null;
    cover?: string | null;
    address?: string | null;
    description?: string | null;
    contact?: string | null;
    leader?: string | null;
    showOrder: number | null;
}

export interface OrganizationDetails extends OrganizationFields {
    id: string;
}

export const organizationApi = {
    tree: () => iamClient.get<OrganizationTree>('/api/organizations/tree'),
    get: (id: string) => iamClient.get<OrganizationDetails>(`/api/organizations/${encodeURIComponent(id)}`),
    save: (fields: OrganizationFields, id?: string) => id
        ? iamClient.put<OrganizationDetails>(`/api/organizations/${encodeURIComponent(id)}`, fields)
        : iamClient.post<OrganizationDetails>('/api/organizations', fields),
    remove: (id: string) => iamClient.delete<AffectedResult>(`/api/organizations/${encodeURIComponent(id)}`),
};
