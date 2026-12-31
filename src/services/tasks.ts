import { orchestratorClient } from '@/services/request';
import type { AffectedResult, PageResult } from '@/types/common';

export const TASKS_CHANGED = 'orbit:tasks-changed';
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type Priority = 'URGENT' | 'HIGH' | 'NORMAL' | 'LOW';

export interface Task {
    id: string;
    title: string;
    description?: string;
    source: string;
    businessType: string;
    businessId: string;
    initiatorId?: string;
    priority: Priority;
    status: TaskStatus;
    groupMode?: 'ALL' | 'ANY';
    claimedByMe?: boolean;
    claimedByOther?: boolean;
    completionMode: 'MANUAL' | 'BUSINESS';
    url?: string;
    createdAt: string;
    dueAt?: string;
}

export interface TaskQuery {
    businessType?: string;
    pageNumber: number;
    pageSize: number;
    status: TaskStatus;
    priority?: Priority;
    keyword?: string;
    start?: string;
    before?: string;
}

export const tasksApi = {
    /** Returns the current user's unfiltered pending count. */
    count: () => orchestratorClient.get<number>('/api/tasks/pending-count'),
    /** Returns the assignments matching the supplied filters and page. */
    list: (query: TaskQuery) => orchestratorClient.get<PageResult<Task>>('/api/tasks', query),
    /** Checks whether the caller still owns a claim for the specified task. */
    ownsClaim: (id: string) => orchestratorClient.get<boolean>(`/api/tasks/${encodeURIComponent(id)}/claimed-by-me`),
    /** Applies the requested action to one assignment and returns the affected count. */
    change: (id: string, action: 'start' | 'complete' | 'release') =>
        orchestratorClient.put<AffectedResult>(`/api/tasks/${encodeURIComponent(id)}/${action}`),
};
