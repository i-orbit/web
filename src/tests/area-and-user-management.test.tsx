import { message } from 'antd';
import { AxiosError, type AxiosResponse } from 'axios';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

it('shows the backend message as a toast and keeps the area retry available', async () => {
    const response = { data: { message: '区域查询失败', detail: 'Legacy detail' } } as AxiosResponse;
    vi.spyOn(iamClient, 'get')
        .mockRejectedValueOnce(new AxiosError('Request failed', undefined, undefined, undefined, response))
        .mockResolvedValueOnce({ nodes: [] })
        .mockResolvedValueOnce({ total: 0, elements: [] });

    try {
        render(<AreaManagement />);
        const tree = within(screen.getByRole('region', { name: '区域树' }));
        expect((await screen.findByText('区域查询失败')).closest('.ant-message-error')).toBeInTheDocument();
        expect(tree.queryByText('区域查询失败')).toBeNull();

        fireEvent.click(tree.getByRole('button', { name: /^重\s*试$/ }));
        expect(await tree.findByText('暂无区域')).toBeInTheDocument();
    } finally {
        await act(async () => message.destroy());
    }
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

it('opens child creation for the clicked area without changing the selected detail', async () => {
    vi.spyOn(iamClient, 'get')
        .mockResolvedValueOnce({ total: 2, elements: [{ id: 'a', name: '东区' }, { id: 'b', name: '西区' }] })
        .mockResolvedValueOnce({ nodes: [] });
    render(<AreaManagement />);
    const tree = within(screen.getByRole('region', { name: '区域树' }));
    await tree.findByText('西区');
    fireEvent.click(tree.getAllByRole('button', { name: '新建下级' })[1]);
    expect(within(await screen.findByRole('dialog')).getByDisplayValue('西区')).toBeDisabled();
    expect(screen.getByRole('heading', { name: '东区' })).toBeInTheDocument();
});

it('requests a generated password by ID and clears it when dismissed', async () => {
    const user = { id: 'user-1', username: 'operator', name: 'Jo', email: null, phone: null, status: 1 };
    vi.spyOn(userApi, 'pagination').mockResolvedValue({ pageNumber: 1, pageSize: 20, total: 1, elements: [user] });
    const reset = vi.spyOn(userApi, 'resetPassword').mockResolvedValue({ temporaryPassword: 'generated-value' });
    render(<UserManagement />);
    fireEvent.click(await screen.findByText('重置密码'));
    const dialog = within(await screen.findByRole('dialog'));
    expect(reset).not.toHaveBeenCalled();
    expect(dialog.queryByRole('textbox')).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: /确\s*定/ }));
    expect(await screen.findByText('generated-value')).toBeInTheDocument();
    expect(reset).toHaveBeenCalledExactlyOnceWith(user.id);
    fireEvent.click(screen.getByText('我已保存'));
    await waitFor(() => expect(screen.queryByText('generated-value')).toBeNull());
});
