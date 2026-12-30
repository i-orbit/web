import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { dictionaryApi } from '@/services/dictionary';
import type { DictionaryCategory } from '@/types/dictionary';
import Tasks from '@/pages/tasks';
import { tasksApi, type Task } from '@/services/tasks';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const task: Task = {
    id: 'one', title: 'Review', description: 'Check the request', source: 'iam', businessType: 'Review request',
    businessId: '123', priority: 'NORMAL', status: 'PENDING', createdAt: '2026-01-01T00:00:00Z', completionMode: 'MANUAL',
};

/** Renders the supplied assignment with a destination and returns the change spy. */
function renderTasks(item: Task) {
    vi.spyOn(tasksApi, 'list').mockResolvedValue({ pageNumber: 1, pageSize: 10, total: 1, elements: [item] });
    const change = vi.spyOn(tasksApi, 'change').mockResolvedValue({ affected: 1 });
    render(<MemoryRouter><Routes>
        <Route path="/" element={<Tasks />} />
        <Route path="/review" element={<p>Destination</p>} />
    </Routes></MemoryRouter>);
    return change;
}

it('opens details without changing progress and completes manual tasks', async () => {
    const change = renderTasks(task);
    fireEvent.click(await screen.findByText('Review'));
    const dialog = within(await screen.findByRole('dialog'));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByText('标记完成'));
    await waitFor(() => expect(change).toHaveBeenCalledWith('one', 'complete'));
    await waitFor(() => expect(tasksApi.list).toHaveBeenCalledTimes(2));
});

it('starts business tasks before navigation without exposing manual completion', async () => {
    const change = renderTasks({ ...task, completionMode: 'BUSINESS', url: '/review' });
    const button = await screen.findByText('去处理');
    expect(screen.queryByText('标记完成')).toBeNull();
    fireEvent.click(button);
    expect(await screen.findByText('Destination')).toBeInTheDocument();
    expect(change).toHaveBeenCalledWith('one', 'start');
});

it('combines status, priority and creation date filters', async () => {
    renderTasks(task);
    await screen.findByText('Review');
    for (const name of ['处理中', '紧急', '近一月']) {
        fireEvent.click(screen.getByRole('radio', { name }));
    }
    await waitFor(() => expect(tasksApi.list).toHaveBeenLastCalledWith(expect.objectContaining({
        pageNumber: 1, pageSize: 10, priority: 'URGENT', status: 'IN_PROGRESS', start: expect.any(String), before: expect.any(String),
    })));
});

it('keeps another member’s active claim read-only', async () => {
    renderTasks({ ...task, status: 'IN_PROGRESS', groupMode: 'ANY', claimedByOther: true, url: '/review' });
    expect(await screen.findByText('其他成员处理中')).toBeInTheDocument();
    expect(screen.queryByText('去处理')).toBeNull();
    expect(screen.queryByText('标记完成')).toBeNull();
    expect(screen.queryByText('释放任务')).toBeNull();
});

it('allows the current owner to return a claim to the group', async () => {
    const change = renderTasks({ ...task, status: 'IN_PROGRESS', groupMode: 'ANY', claimedByMe: true });
    fireEvent.click(await screen.findByText('释放任务'));
    expect(change).toHaveBeenCalledWith('one', 'release');
});

it('offers a claim before completing a shared assignment', async () => {
    const change = renderTasks({ ...task, groupMode: 'ANY' });
    fireEvent.click(await screen.findByText('领取并处理'));
    expect(change).toHaveBeenCalledWith('one', 'start');
    expect(screen.queryByText('标记完成')).toBeNull();
});

it('shows dictionary labels and filters by the stable code', async () => {
    vi.spyOn(dictionaryApi, 'category').mockResolvedValue({
        status: 1, items: [{ target: { code: 'TENANT', name: '租户', status: 1, tenantId: null } }],
    } as DictionaryCategory);
    renderTasks({ ...task, businessType: 'TENANT' });
    expect(await screen.findByText('租户')).toBeTruthy();
    expect(dictionaryApi.category).toHaveBeenCalledWith('BUSINESS_TYPE');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '业务类型' }));
    fireEvent.click(await screen.findByText('租户', { selector: '.ant-select-item-option-content' }));
    await waitFor(() => expect(tasksApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ businessType: 'TENANT', pageNumber: 1 }),
    ));
});
