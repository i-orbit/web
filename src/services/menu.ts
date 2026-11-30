import { iamClient } from '@/services/request';
import type { AffectedResult } from '@/types/common';
import type { MenuNode, MenuPayload, MenuQuery, MenuScope } from '@/types/menu';

export const menuApi = {
  current: () => iamClient.get<MenuNode[]>('/api/menus/current'),

  scope: () => iamClient.get<MenuScope>('/api/menus/scope'),

  tree: (params?: MenuQuery) => iamClient.get<MenuNode[]>('/api/menus/tree', { ...params }),

  create: (payload: MenuPayload) => iamClient.post<MenuNode>('/api/menus', payload),

  update: (payload: MenuPayload) => iamClient.put<MenuNode>('/api/menus', payload),

  remove: (id: string) => iamClient.delete<AffectedResult>(`/api/menus/${id}`),

  updateStatus: (id: string, status: number) =>
    iamClient.put<MenuNode>(`/api/menus/${id}/status`, { status }),

  roleMenuIds: (roleId: string) => iamClient.get<string[]>(`/api/roles/${roleId}/menus`),

  updateRoleMenus: (roleId: string, menuIds: string[]) =>
    iamClient.put<string[]>(`/api/roles/${roleId}/menus`, { menuIds }),
};
