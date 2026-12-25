import { iamClient } from '@/services/request';
import type { AffectedResult, PageResult } from '@/types/common';
import type { AuthenticatedUser, ManagedUser, SaveUser, UserProfile } from '@/types/user';

export const userApi = {
    pagination: (query: { pageNumber: number; pageSize: number; keywords?: string; status?: number }) =>
        iamClient.get<PageResult<ManagedUser>>('/api/users', query),

    detail: (id: string) => iamClient.get<ManagedUser>(`/api/users/${encodeURIComponent(id)}`),

    save: (payload: SaveUser) => payload.id
        ? iamClient.put<ManagedUser>('/api/users', payload)
        : iamClient.post<ManagedUser>('/api/users', payload),

    remove: (id: string) => iamClient.delete<AffectedResult>(`/api/users/${encodeURIComponent(id)}`),

    current: () => iamClient.get<AuthenticatedUser | null>('/api/users/current'),

    get: (id: string) => iamClient.get<UserProfile>(`/api/users/${id}`),

    /** Returns the server-generated temporary password for the managed account ID. */
    resetPassword: (id: string) =>
        iamClient.put<{ temporaryPassword: string }>(`/api/users/passwords/${encodeURIComponent(id)}/reset`),

    updatePassword: (payload: { oldPassword: string; newPassword: string }) =>
        iamClient.put<AffectedResult>('/api/users/passwords/current', payload),
};
