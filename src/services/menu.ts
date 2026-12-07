import { iamClient } from '@/services/request';
import type { AffectedResult, TreeNode } from '@/types/common';
import type { MenuNode, MenuPayload, MenuQuery, MenuScope, MenuVO } from '@/types/menu';

function toMenuNode(node: TreeNode<MenuVO>): MenuNode {
    return {
        ...node.target,
        children: node.children.map(toMenuNode),
    };
}

export const menuApi = {
    current: () =>
        iamClient
            .get<TreeNode<MenuVO>[]>('/api/menus/current')
            .then((nodes) => nodes.map(toMenuNode)),

    scope: () => iamClient.get<MenuScope>('/api/menus/scope'),

    tree: (params?: MenuQuery) =>
        iamClient
            .get<TreeNode<MenuVO>[]>('/api/menus/tree', { ...params })
            .then((nodes) => nodes.map(toMenuNode)),

    create: (payload: MenuPayload) => iamClient.post<MenuNode>('/api/menus', payload),

    update: (payload: MenuPayload) => iamClient.put<MenuNode>('/api/menus', payload),

    remove: (id: string) => iamClient.delete<AffectedResult>(`/api/menus/${id}`),

    updateStatus: (id: string, status: number) =>
        iamClient.put<MenuNode>(`/api/menus/${id}/status`, { status }),

    roleMenuIds: (roleId: string) => iamClient.get<string[]>(`/api/roles/${roleId}/menus`),

    updateRoleMenus: (roleId: string, menuIds: string[]) =>
        iamClient.put<string[]>(`/api/roles/${roleId}/menus`, { menuIds }),
};
