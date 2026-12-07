import type { TreeNode } from '@/types/common';

export interface DictionaryCategory {
    id: string;
    parentId: string | null;
    code: string;
    name: string;
    description: string | null;
    displayOrder: number;
    status: number;
    path: string | null;
    maxAllowedLevel: number;
    items?: TreeNode<DictionaryItem>[] | null;
}

export interface DictionaryItem {
    id: string;
    tenantId: string | null;
    categoryCode: string;
    parentId: string | null;
    code: string;
    name: string;
    description: string | null;
    displayOrder: number;
    status: number;
    path: string | null;
}

export interface DictionaryCategoryPayload {
    id?: string;
    parentId?: string | null;
    code: string;
    name: string;
    description?: string;
    displayOrder: number;
    status: number;
    maxAllowedLevel: number;
}

export interface DictionaryItemPayload {
    id?: string;
    categoryCode: string;
    parentId?: string | null;
    code: string;
    name: string;
    description?: string;
    displayOrder: number;
    status: number;
    tenantId?: string | null;
}
