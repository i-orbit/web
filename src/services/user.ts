import { iamClient } from '@/services/request';
import type { AffectedResult } from '@/types/common';
import type { AuthenticatedUser, UserProfile } from '@/types/user';

export const userApi = {
    current: () => iamClient.get<AuthenticatedUser | null>('/api/users/current'),

    get: (id: string) => iamClient.get<UserProfile>(`/api/users/${id}`),

    updatePassword: (payload: { oldPassword: string; newPassword: string }) =>
        iamClient.put<AffectedResult>('/api/users/passwords/current', payload),
};
