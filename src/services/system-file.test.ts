import { beforeEach, describe, expect, it, vi } from 'vitest';
import { coreClient } from './request';
import { uploadSystemFile } from './system-file';

vi.mock('./request', () => ({
    coreClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const sha256 = 'a'.repeat(64);
const fileMeta = {
    id: '1234567890abcdef1234567890abcdef',
    sha256,
    originalName: 'bird.png',
    sizeBytes: 3,
    verificationStatus: 'VERIFIED',
    extension: 'png',
};

beforeEach(() => {
    vi.resetAllMocks();
});

describe('uploadSystemFile', () => {
    it('uses the matched file without sending any part', async () => {
        vi.mocked(coreClient.post).mockResolvedValue({ file: fileMeta });
        const signal = new AbortController().signal;
        const file = new File(['abc'], 'bird.png');

        await expect(uploadSystemFile(file, { sha256 }, signal, vi.fn())).resolves.toEqual(fileMeta);
        expect(coreClient.post).toHaveBeenCalledWith(
            '/api/files/uploads', { originalName: file.name, sizeBytes: 3, sha256 }, { signal },
        );
        expect(coreClient.put).not.toHaveBeenCalled();
    });

    it('resumes with only missing parts and completes the existing session', async () => {
        const session = '/api/files/uploads/resume';
        vi.mocked(coreClient.get).mockResolvedValue({
            uploadId: 'resume', phase: 'UPLOADING', partCount: 2, partSizeBytes: 2, uploadedParts: [1],
        });
        vi.mocked(coreClient.post).mockResolvedValue({ file: fileMeta });
        const signal = new AbortController().signal;

        await expect(uploadSystemFile(
            new File(['abc'], 'bird.png'), { sha256, uploadId: 'resume' }, signal, vi.fn(),
        )).resolves.toEqual(fileMeta);
        expect(coreClient.put).toHaveBeenCalledTimes(1);
        const [path, body] = vi.mocked(coreClient.put).mock.calls[0];
        expect(path).toBe(session + '/parts/2');
        expect(((body as FormData).get('file') as File).size).toBe(1);
        expect(coreClient.post).toHaveBeenCalledWith(session + '/complete', undefined, { signal });
    });
});
