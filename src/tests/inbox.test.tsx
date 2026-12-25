import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import dayjs from 'dayjs';
import { afterEach, expect, it, vi } from 'vitest';
import Inbox, { dateBounds } from '@/pages/inbox';
import { inboxApi, type InboxMessage } from '@/services/inbox';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const items: InboxMessage[] = [
    { id: '1', title: 'Welcome', content: 'First message', createdAt: '2026-12-25T04:30:00Z', readStatus: 'UNREAD' },
    { id: '2', title: 'Notice', content: 'Second message', createdAt: '2026-12-24T02:00:00Z', readStatus: 'READ' },
];

/** Renders two deliveries and returns the status update spy. */
function renderInbox() {
    vi.spyOn(inboxApi, 'list').mockResolvedValue({ pageNumber: 1, pageSize: 10, total: 2, elements: items });
    const mark = vi.spyOn(inboxApi, 'mark').mockResolvedValue({ affected: 1 });
    render(<Inbox />);
    return mark;
}

it('uses local calendar boundaries, including the final custom day', () => {
    const now = dayjs('2026-03-01T14:00:00');
    const before = dayjs('2026-03-02').toISOString();
    expect(dateBounds('today', null, now)).toEqual({ start: dayjs('2026-03-01').toISOString(), before });
    expect(dateBounds('yesterday', null, now)).toEqual({
        start: dayjs('2026-02-28').toISOString(), before: dayjs('2026-03-01').toISOString(),
    });
    expect(dateBounds('days', null, now)).toEqual({ start: dayjs('2026-02-27').toISOString(), before });
    expect(dateBounds('months', null, now)).toEqual({ start: dayjs('2025-12-01').toISOString(), before });
    expect(dateBounds('custom', [dayjs('2026-02-10'), now])).toEqual({ start: dayjs('2026-02-10').toISOString(), before });
});

it('marks a message when opened and allows restoring unread state', async () => {
    const mark = renderInbox();
    fireEvent.click(await screen.findByText('Welcome'));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('First message')).toBeInTheDocument();
    expect(mark).toHaveBeenCalledWith(['1'], 'READ');
    // Ant Design can update the label before its internal loading state accepts clicks.
    const restore = await dialog.findByRole('button', { name: /标为未读/ });
    await waitFor(() => {
        expect(restore).toBeEnabled();
        expect(restore).not.toHaveClass('ant-btn-loading');
    });
    fireEvent.click(restore);
    expect(mark).toHaveBeenNthCalledWith(2, ['1'], 'UNREAD');
    await dialog.findByRole('button', { name: /标为已读/ });
});

it('marks the selected page in one request and clears selection when filtering', async () => {
    const mark = renderInbox();
    await screen.findByText('Welcome');
    fireEvent.click(screen.getByText('本页全选'));
    fireEvent.click(screen.getByText('标为已读'));
    expect(mark).toHaveBeenCalledExactlyOnceWith(['1', '2'], 'READ');
    await waitFor(() => expect(inboxApi.list).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('radio', { name: '未读' }));
    await waitFor(() => expect(inboxApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ readingStatuses: 'UNREAD' })));
    expect(screen.getByRole('button', { name: '标为已读' })).toBeDisabled();
});
