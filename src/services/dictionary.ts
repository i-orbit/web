import { coreClient } from '@/services/request';
import type { AffectedResult } from '@/types/common';
import type {
    DictionaryCategory,
    DictionaryCategoryPayload,
    DictionaryItem,
    DictionaryItemPayload,
} from '@/types/dictionary';

export const dictionaryApi = {
    categories: () => coreClient.get<DictionaryCategory[]>('/api/dictionaries/categories'),

    category: (code: string) =>
        coreClient.get<DictionaryCategory>(
            `/api/dictionaries/categories/${encodeURIComponent(code)}`,
        ),

    createCategory: (payload: DictionaryCategoryPayload) =>
        coreClient.post<DictionaryCategory>('/api/dictionaries/categories', payload),

    updateCategory: (payload: DictionaryCategoryPayload) =>
        coreClient.put<DictionaryCategory>('/api/dictionaries/categories', payload),

    removeCategory: (id: string) =>
        coreClient.delete<AffectedResult>(`/api/dictionaries/categories/${id}`),

    createItem: (payload: DictionaryItemPayload) =>
        coreClient.post<DictionaryItem>('/api/dictionaries/items', payload),

    updateItem: (payload: DictionaryItemPayload) =>
        coreClient.put<DictionaryItem>('/api/dictionaries/items', payload),

    removeItem: (id: string) => coreClient.delete<AffectedResult>(`/api/dictionaries/items/${id}`),
};
