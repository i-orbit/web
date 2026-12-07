import { iamClient } from '@/services/request';
import type { AffectedResult, TreeNode } from '@/types/common';
import type { StandardMenuNode, StandardMenuPayload, StandardMenuVO } from '@/types/standard-menu';

function toStandardMenuNode(node: TreeNode<StandardMenuVO>): StandardMenuNode {
    return {
        ...node.target,
        children: node.children.map(toStandardMenuNode),
    };
}

export const standardMenuApi = {
    tree: (moduleCode: string) =>
        iamClient
            .get<TreeNode<StandardMenuVO>[]>('/api/standard-menus/tree', { moduleCode })
            .then((nodes) => nodes.map(toStandardMenuNode)),

    create: (payload: StandardMenuPayload) =>
        iamClient.post<StandardMenuVO>('/api/standard-menus', payload),

    update: (payload: StandardMenuPayload) =>
        iamClient.put<StandardMenuVO>('/api/standard-menus', payload),

    remove: (id: string) => iamClient.delete<AffectedResult>(`/api/standard-menus/${id}`),

    sync: (moduleCode: string) =>
        iamClient.post<AffectedResult>(`/api/standard-menus/sync/${moduleCode}`),
};
