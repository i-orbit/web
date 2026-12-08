import { iamClient } from '@/services/request';
import type { AffectedResult, PageResult } from '@/types/common';

export interface UserOption {
    id: string;
    name: string | null;
    username: string;
}

export interface UserGroup {
    id: string;
    name: string;
    description: string;
    purpose: string;
    leader: UserOption | null;
    members: UserOption[];
}

export interface SaveUserGroup {
    name: string;
    description: string;
    purpose: string;
    leaderId?: string;
    memberIds: string[];
}

interface SearchPage {
    keywords?: string;
    pageNumber: number;
    pageSize: number;
}

const endpoint = '/api/user-groups';

export const userGroupApi = {
    list: (query: SearchPage) => iamClient.get<PageResult<UserGroup>>(endpoint, query),
    users: (query: SearchPage) => iamClient.get<PageResult<UserOption>>(`${endpoint}/user-options`, query),
    get: (id: string) => iamClient.get<UserGroup>(`${endpoint}/${encodeURIComponent(id)}`),
    save: (data: SaveUserGroup, id?: string) =>
        id
            ? iamClient.put<UserGroup>(`${endpoint}/${encodeURIComponent(id)}`, data)
            : iamClient.post<UserGroup>(endpoint, data),
    remove: (id: string) => iamClient.delete<AffectedResult>(`${endpoint}/${encodeURIComponent(id)}`),
};
