import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PositionManagement from '@/pages/system/position-management';
import { iamClient } from '@/services/request';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it('groups positions by organization and switches the details and members together', async () => {
    vi.spyOn(iamClient, 'get')
        .mockResolvedValueOnce({ nodes: [{ id: 'org', name: '制造部' }] })
        .mockResolvedValueOnce([
            { id: 'a', organizationId: 'org', name: '主管', code: 'A', memberCount: 1 },
            { id: 'b', organizationId: 'org', name: '技师', code: 'B', memberCount: 0,
                description: '设备维护', responsibilities: '日常巡检' },
        ])
        .mockResolvedValueOnce([{ id: 'u', username: 'alex', name: 'Alex' }])
        .mockResolvedValueOnce([]);
    render(<PositionManagement />);
    await screen.findByText('Alex');
    expect(screen.getByText('主管 (1)')).toBeTruthy();
    fireEvent.click(screen.getByText('技师 (0)'));
    await screen.findByText('日常巡检');
    expect(screen.getByText('设备维护')).toBeTruthy();
    expect(screen.queryByText('Alex')).toBeNull();
    expect(iamClient.get).toHaveBeenLastCalledWith('/api/positions/b/members');
});

it('preselects the organization when creating its first position', async () => {
    vi.spyOn(iamClient, 'get')
        .mockResolvedValueOnce({ nodes: [{ id: 'org', name: '制造部' }] })
        .mockResolvedValueOnce([]);
    render(<PositionManagement />);
    await screen.findByText('制造部');
    fireEvent.click(screen.getByText('新建岗位'));
    await screen.findByRole('dialog');
    expect(screen.getAllByText('制造部')).toHaveLength(2);
});
