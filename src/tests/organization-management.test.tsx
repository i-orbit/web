import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OrganizationManagement from '@/pages/system/organization-management';
import { organizationApi } from '@/services/organization';
import { iamClient } from '@/services/request';
import { fetchSystemFile, uploadSystemFile } from '@/services/system-file';

vi.mock('@/services/organization', async (importOriginal) => ({
    organizationApi: {
        tree: vi.fn((await importOriginal<typeof import('@/services/organization')>()).organizationApi.tree),
        get: vi.fn(),
        save: vi.fn(),
    },
}));

vi.mock('@/services/system-file', async (importOriginal) => ({
    ...await importOriginal<typeof import('@/services/system-file')>(),
    uploadSystemFile: vi.fn(),
    fetchSystemFile: vi.fn(),
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('OrganizationManagement', () => {
    it('shows the restricted root but only loads details for manageable organizations', async () => {
        vi.spyOn(iamClient, 'get').mockResolvedValueOnce([
            { id: 'root', name: '总部', authorized: false, children: [
                { id: 'child', name: '生产部', authorized: true, children: [] },
            ] },
        ]).mockResolvedValueOnce({ roleCodes: [], permissionCodes: [] });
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

    it('uploads the bird’s-eye image and saves the returned private file ID', async () => {
        const organization = { id: 'plant', name: '工厂', code: 'PLANT', type: 3, status: 1, showOrder: 0 };
        const fileId = '1234567890abcdef1234567890abcdef';
        vi.mocked(organizationApi.tree).mockResolvedValue({
            canCreate: false,
            nodes: [{ id: 'plant', parentId: null, name: '工厂', manageable: true }],
        });
        vi.mocked(organizationApi.get).mockResolvedValue(organization);
        vi.mocked(organizationApi.save).mockResolvedValue({ ...organization, cover: fileId });
        vi.mocked(fetchSystemFile).mockResolvedValue(new Blob(['image']));
        class TestUrl extends URL {
            static createObjectURL = vi.fn(() => 'blob:preview');
            static revokeObjectURL = vi.fn();
        }
        vi.stubGlobal('URL', TestUrl);
        vi.mocked(uploadSystemFile).mockResolvedValue({
            id: fileId, sha256: 'a'.repeat(64), originalName: 'bird.png', sizeBytes: 3,
            extension: 'png', verificationStatus: 'VERIFIED',
        });

        render(<OrganizationManagement />);
        const detail = within(screen.getByRole('region', { name: '组织详情' }));
        await detail.findByText(organization.code);
        fireEvent.click(screen.getByRole('button', { name: /^编\s*辑$/ }));
        const file = new File(['abc'], 'bird.png', { type: 'image/png' });
        fireEvent.change(await detail.findByLabelText('鸟瞰图'), { target: { files: [file] } });

        expect(await screen.findByAltText('鸟瞰图预览')).toHaveAttribute('src', 'blob:preview');
        expect(uploadSystemFile).toHaveBeenCalledWith(file, {}, expect.any(AbortSignal), expect.any(Function));
        fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
        await waitFor(() => expect(organizationApi.save).toHaveBeenCalledWith(
            expect.objectContaining({ cover: fileId }), 'plant',
        ));
        await detail.findByText(organization.code);
        expect(fetchSystemFile).toHaveBeenCalledWith(fileId, expect.any(AbortSignal));
    });

});

it('loads the clicked organization before opening its editor', async () => {
    vi.mocked(organizationApi.tree).mockResolvedValue({ canCreate: true, nodes: [
        { id: 'a', parentId: null, name: '总部', manageable: true },
        { id: 'b', parentId: 'a', name: '分部', manageable: true },
    ] });
    vi.mocked(organizationApi.get).mockImplementation(async id => ({
        id, name: id === 'a' ? '总部' : '分部', code: id, type: 2, status: 1, showOrder: 0,
    }));
    render(<OrganizationManagement />);
    const tree = within(screen.getByRole('region', { name: '组织树' }));
    await within(screen.getByRole('region', { name: '组织详情' })).findByText('a');
    expect(tree.getByRole('button', { name: '新建根组织' })).toBeEnabled();
    fireEvent.click(tree.getAllByRole('button', { name: '编辑' })[1]);
    expect(await screen.findByLabelText('组织名称')).toHaveValue('分部');
});
