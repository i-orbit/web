import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AreaManagement from '@/pages/system/area-management';
import { UserManagement } from '@/pages/system/basic-configuration-pages';
import { iamClient } from '@/services/request';
import { userApi } from '@/services/user';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

it('links areas across pages and shows the selected child and its organization', async () => {
    vi.spyOn(iamClient, 'get')
        .mockResolvedValueOnce({ total: 2, elements: [
            { id: 'child', parentId: 'root', name: '生产一区', type: 'PRODUCTION_AREA', organizationId: 'org' },
        ] })
        .mockResolvedValueOnce({ nodes: [{ id: 'org', name: '制造部' }] })
        .mockResolvedValueOnce({ total: 2, elements: [
            { id: 'root', name: '东区工厂', code: 'EAST', type: 'FACTORY_SITE' },
        ] });

    render(<AreaManagement />);
    const tree = within(screen.getByRole('region', { name: '区域树' }));
    const detail = within(screen.getByRole('region', { name: '区域详情' }));
    expect(await detail.findByText('EAST')).toBeInTheDocument();

    fireEvent.click(await tree.findByText('生产一区'));
    expect(detail.getByRole('heading', { name: '生产一区' })).toBeInTheDocument();
    expect(detail.getByText('东区工厂')).toBeInTheDocument();
    expect(detail.getByText('制造部')).toBeInTheDocument();
});

it('shows directory employee numbers and extended profile fields in user details', async () => {
    const user = { id: 'user-1', username: 'operator', name: '张三', employeeNumber: 'E001',
        email: null, phone: null, status: 1 };
    vi.spyOn(userApi, 'pagination').mockResolvedValue({ pageNumber: 1, pageSize: 20, total: 1, elements: [user] });
    vi.spyOn(userApi, 'detail').mockResolvedValue({
        ...user,
        employmentStatusShowValue: '在职',
        primaryOrganization: { id: 'org', name: '制造部' },
        birthday: 'invalid',
        remark: '负责一号生产线',
    });

    render(<UserManagement />);
    expect(await screen.findByText('E001')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^详\s*情$/ }));
    const detail = within(await screen.findByRole('dialog'));
    expect(detail.getByText('在职')).toBeInTheDocument();
    expect(detail.getByText('制造部')).toBeInTheDocument();
    expect(detail.getByText('负责一号生产线')).toBeInTheDocument();
});
