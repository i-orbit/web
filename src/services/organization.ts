import { iamClient } from '@/services/request';
import { userApi } from '@/services/user';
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

interface OrganizationTreeResponseNode {
    id: string;
    name: string;
    authorized: boolean;
    children?: OrganizationTreeResponseNode[] | null;
}

/** Appends a nested response's nodes in display order, recording each node's parent ID. */
function appendOrganizationNodes(
    source: OrganizationTreeResponseNode[], parentId: string | null, nodes: OrganizationNode[],
): void {
    for (const { id, name, authorized, children } of source) {
        nodes.push({ id, name, parentId, manageable: authorized === true });
        if (children?.length) appendOrganizationNodes(children, id, nodes);
    }
}

export const organizationApi = {
    /** Returns the visible organization nodes and whether the current user can create organizations. */
    async tree(): Promise<OrganizationTree> {
        const result = await iamClient.get<OrganizationTree | OrganizationTreeResponseNode[]>('/api/organizations/tree');
        if (!Array.isArray(result)) {
            if (Array.isArray(result?.nodes)) return result;
            throw new Error('组织树接口返回的数据格式无效');
        }

        const nodes: OrganizationNode[] = [];
        appendOrganizationNodes(result, null, nodes);
        const user = await userApi.current();
        const canCreate = user?.tenantAdministrator === true || user?.roleCodes?.includes('TENANT_ADMIN') === true
            || user?.permissionCodes?.includes('ORG_MANAGE') === true;
        return { nodes, canCreate };
    },
    get: (id: string) => iamClient.get<OrganizationDetails>(`/api/organizations/${encodeURIComponent(id)}`),
    save: (fields: OrganizationFields, id?: string) => id
        ? iamClient.put<OrganizationDetails>(`/api/organizations/${encodeURIComponent(id)}`, fields)
        : iamClient.post<OrganizationDetails>('/api/organizations', fields),
    remove: (id: string) => iamClient.delete<AffectedResult>(`/api/organizations/${encodeURIComponent(id)}`),
};
