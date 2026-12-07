import { iamClient } from '@/services/request';
import type { ModuleOption } from '@/types/menu';
import type { Module, ModulePayload, ModuleQuery } from '@/types/module';

export const moduleApi = {
    list: (params?: ModuleQuery) => iamClient.get<Module[]>('/api/modules', { ...params }),

    options: () => iamClient.get<ModuleOption[]>('/api/modules/options'),

    create: (payload: ModulePayload) => iamClient.post<Module>('/api/modules', payload),

    update: (payload: ModulePayload) => iamClient.put<Module>('/api/modules', payload),

    remove: (id: string) => iamClient.delete<{ affected: number }>(`/api/modules/${id}`),
};
