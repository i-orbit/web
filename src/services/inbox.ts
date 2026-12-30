import { messageClient } from '@/services/request';
import type { AffectedResult, PageResult } from '@/types/common';

export const INBOX_CHANGED = 'orbit:inbox-changed';
export type ReadStatus = 'UNREAD' | 'READ';

export interface InboxMessage {
    id: string;
    source?: string;
    businessType?: string;
    businessId?: string;
    messageType?: string;
    title: string;
    content: string;
    createdAt: string;
    readStatus: ReadStatus;
}

interface InboxQuery {
    businessType?: string;
    pageNumber: number;
    pageSize: number;
    readingStatuses?: ReadStatus;
    start?: string;
    before?: string;
}

export const inboxApi = {
    /** Returns the current user's unread count across all dates. */
    count: () => messageClient.get<number>('/api/messages/unread-count'),

    /** Returns the specified page of the user's filtered system messages. */
    list: (query: InboxQuery) => messageClient.get<PageResult<InboxMessage>>('/api/messages', query),

    /** Applies a read state to the supplied message IDs and returns the affected count. */
    mark: (ids: string[], status: ReadStatus) =>
        messageClient.put<AffectedResult>('/api/messages/read-status', { ids, status }),
};
