import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OrganizationManagement from '@/pages/system/organization-management';
import { organizationApi } from '@/services/organization';

vi.mock('@/services/organization', () => ({
    organizationApi: { tree: vi.fn(), get: vi.fn() },
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('OrganizationManagement', () => {
    it('shows the restricted root but only loads details for manageable organizations', async () => {
        vi.mocked(organizationApi.tree).mockResolvedValue({
            canCreate: false,
            nodes: [
                { id: 'root', parentId: null, name: '总部', manageable: false },
                { id: 'child', parentId: 'root', name: '生产部', manageable: true },
            ],
        });
        vi.mocked(organizationApi.get).mockResolvedValue({
            id: 'child', parentId: 'root', name: '生产部', code: 'PROD', type: 4, status: 1,
            showOrder: 0, description: '负责生产运营', contact: '联系人甲', leader: '负责人乙',
        });

        render(<OrganizationManagement />);
        expect(await screen.findByText('负责生产运营')).toBeInTheDocument();
        const tree = screen.getByRole('region', { name: '组织树' });
        const root = within(tree).getByText('总部');
        expect(root).toHaveAttribute('title', '无管理权限');
        fireEvent.click(root);
        expect(organizationApi.get).toHaveBeenCalledTimes(1);
        expect(organizationApi.get).toHaveBeenCalledWith('child');
        expect(screen.getByText('联系人甲')).toBeInTheDocument();
        expect(screen.getByText('负责人乙')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /^编\s*辑$/ }));
        const detail = screen.getByRole('region', { name: '组织详情' });
        expect(within(detail).getByLabelText('组织名称')).toHaveValue('生产部');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: '新建根组织' })).not.toBeInTheDocument();
    });
});
