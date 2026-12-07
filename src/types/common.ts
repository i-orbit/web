export interface PageResult<T> {
    pageNumber: number;
    pageSize: number;
    total: number;
    elements: T[];
}

export interface AffectedResult {
    affected: number;
}

export interface TreeNode<T> {
    id: string;
    name: string;
    target: T;
    hasAuthority: boolean;
    children: TreeNode<T>[];
}
